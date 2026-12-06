import crypto from "node:crypto"
import fs from "node:fs"
import path from "node:path"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { getDb } from "./db"
import type { User } from "./types"

const COOKIE = "dfw_session"
const MAX_AGE = 60 * 60 * 24 * 30 // 30 days

function secret(): string {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET
  const file = path.join(process.cwd(), ".data", "session.key")
  if (fs.existsSync(file)) return fs.readFileSync(file, "utf8").trim()
  const key = crypto.randomBytes(32).toString("hex")
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, key, { mode: 0o600 })
  return key
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16)
  const hash = crypto.scryptSync(password, salt, 64)
  return `${salt.toString("hex")}:${hash.toString("hex")}`
}

export function verifyPassword(password: string, stored: string): boolean {
  const [saltHex, hashHex] = stored.split(":")
  if (!saltHex || !hashHex) return false
  const hash = crypto.scryptSync(password, Buffer.from(saltHex, "hex"), 64)
  const expected = Buffer.from(hashHex, "hex")
  return hash.length === expected.length && crypto.timingSafeEqual(hash, expected)
}

function sign(payload: string): string {
  return crypto.createHmac("sha256", secret()).update(payload).digest("base64url")
}

function encodeSession(userId: string): string {
  const payload = `${userId}.${Date.now() + MAX_AGE * 1000}`
  return `${payload}.${sign(payload)}`
}

function decodeSession(token: string | undefined): string | null {
  if (!token) return null
  const parts = token.split(".")
  if (parts.length !== 3) return null
  const [userId, exp, mac] = parts
  const payload = `${userId}.${exp}`
  const expected = sign(payload)
  if (mac.length !== expected.length) return null
  if (!crypto.timingSafeEqual(Buffer.from(mac), Buffer.from(expected))) return null
  if (Number(exp) < Date.now()) return null
  return userId
}

interface UserRow {
  id: string
  name: string
  email: string
  passwordHash: string
}

export function registerUser(name: string, email: string, password: string): User {
  const db = getDb()
  const id = crypto.randomUUID()
  const exists = db.prepare("SELECT id FROM users WHERE email = ?").get(email)
  if (exists) throw new Error("Email sudah terdaftar")
  db.prepare(
    "INSERT INTO users (id, name, email, passwordHash, createdAt) VALUES (?, ?, ?, ?, ?)"
  ).run(id, name, email, hashPassword(password), new Date().toISOString())
  return { id, name, email }
}

export function authenticateUser(email: string, password: string): User | null {
  const row = getDb()
    .prepare("SELECT id, name, email, passwordHash FROM users WHERE email = ?")
    .get(email) as UserRow | undefined
  if (!row || !verifyPassword(password, row.passwordHash)) return null
  return { id: row.id, name: row.name, email: row.email }
}

export async function startSession(userId: string): Promise<void> {
  const store = await cookies()
  store.set(COOKIE, encodeSession(userId), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
    secure: process.env.NODE_ENV === "production",
  })
}

export async function endSession(): Promise<void> {
  const store = await cookies()
  store.delete(COOKIE)
}

export async function getCurrentUser(): Promise<User | null> {
  const store = await cookies()
  const userId = decodeSession(store.get(COOKIE)?.value)
  if (!userId) return null
  const row = getDb()
    .prepare("SELECT id, name, email FROM users WHERE id = ?")
    .get(userId) as User | undefined
  return row ?? null
}

/** Use in protected pages: returns the user or redirects to /login. */
export async function requireUser(): Promise<User> {
  const user = await getCurrentUser()
  if (!user) redirect("/login")
  return user
}
