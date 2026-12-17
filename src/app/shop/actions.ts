"use server";

import { revalidatePath } from "next/cache";
import { db } from "~/lib/db";
import type { ShopItem } from "~/lib/shop-shared";

interface ShopItemRow {
  id: string;
  name: string;
  quantity: number | null;
  completed: number;
  created_at: number;
}

export async function getItems(): Promise<ShopItem[]> {
  // Uncompleted items first, then by creation date (oldest first)
  const rows = await db.query<ShopItemRow>(
    `SELECT id, name, quantity, completed, created_at
     FROM shop_items
     ORDER BY completed ASC, created_at ASC`
  );

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    quantity: row.quantity ?? undefined,
    completed: row.completed === 1,
    createdAt: row.created_at,
  }));
}

export async function addItem(formData: FormData): Promise<void> {
  const name = formData.get("item") as string;
  const quantityStr = formData.get("quantity") as string;

  if (!name?.trim()) return;

  const parsed = quantityStr ? parseInt(quantityStr, 10) : NaN;
  const quantity = parsed && !isNaN(parsed) ? parsed : null;

  await db.exec(
    `INSERT INTO shop_items (id, name, quantity, completed, created_at)
     VALUES (?, ?, ?, 0, ?)`,
    [crypto.randomUUID(), name.trim(), quantity, Date.now()]
  );

  // Store suggestion (primary key avoids duplicates)
  await db.exec("INSERT OR IGNORE INTO shop_suggestions (name) VALUES (?)", [
    name.trim().toLowerCase(),
  ]);

  revalidatePath("/shop");
}

export async function toggleItem(id: string): Promise<void> {
  await db.exec(
    "UPDATE shop_items SET completed = 1 - completed WHERE id = ?",
    [id]
  );
  revalidatePath("/shop");
}

export async function deleteItem(id: string): Promise<void> {
  await db.exec("DELETE FROM shop_items WHERE id = ?", [id]);
  revalidatePath("/shop");
}

export async function clearCompleted(): Promise<void> {
  await db.exec("DELETE FROM shop_items WHERE completed = 1");
  revalidatePath("/shop");
}

export async function getSuggestions(): Promise<string[]> {
  const rows = await db.query<{ name: string }>(
    "SELECT name FROM shop_suggestions ORDER BY name"
  );
  return rows.map((row) => row.name);
}
