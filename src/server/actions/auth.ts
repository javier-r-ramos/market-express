"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import {
  createUserSchema,
  setupAdminSchema,
  type CreateUserInput,
  type SetupAdminInput,
} from "@/lib/validations/auth";

type ActionResult = { success: true } | { success: false; error: string };

export async function createFirstAdmin(
  input: SetupAdminInput
): Promise<ActionResult> {
  const parsed = setupAdminSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: "Datos inválidos" };
  }

  const existingUsers = await prisma.user.count();
  if (existingUsers > 0) {
    return {
      success: false,
      error: "Ya existe al menos un usuario. El registro inicial está deshabilitado.",
    };
  }

  const { name, email, password } = parsed.data;
  const hashedPassword = await bcrypt.hash(password, 12);

  await prisma.user.create({
    data: {
      name,
      email: email.toLowerCase(),
      password: hashedPassword,
      role: "ADMIN",
    },
  });

  return { success: true };
}

export async function createEmployee(
  input: CreateUserInput
): Promise<ActionResult> {
  await requireAdmin();

  const parsed = createUserSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: "Datos inválidos" };
  }

  const { name, email, password, role } = parsed.data;

  const existing = await prisma.user.findUnique({
    where: { email: email.toLowerCase() },
  });
  if (existing) {
    return { success: false, error: "Ya existe un usuario con ese email" };
  }

  const hashedPassword = await bcrypt.hash(password, 12);

  await prisma.user.create({
    data: {
      name,
      email: email.toLowerCase(),
      password: hashedPassword,
      role,
    },
  });

  revalidatePath("/usuarios");
  return { success: true };
}

export async function toggleUserActive(
  userId: string,
  active: boolean
): Promise<ActionResult> {
  const currentUser = await requireAdmin();

  if (userId === currentUser.id) {
    return { success: false, error: "No puedes desactivar tu propia cuenta" };
  }

  if (!active) {
    const target = await prisma.user.findUnique({ where: { id: userId } });
    if (target?.role === "ADMIN") {
      const activeAdmins = await prisma.user.count({
        where: { role: "ADMIN", active: true },
      });
      if (activeAdmins <= 1) {
        return {
          success: false,
          error: "Debe existir al menos un administrador activo",
        };
      }
    }
  }

  await prisma.user.update({
    where: { id: userId },
    data: { active },
  });

  revalidatePath("/usuarios");
  return { success: true };
}
