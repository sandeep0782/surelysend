import type { Request, Response } from "express";
import argon2 from "argon2";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";

import { User } from "../models/User";

const loginSchema = z.object({
  email: z.email(),
  password: z.string().min(1),
});

const COOKIE_NAME = "access_token";
const SESSION_DURATION_MS = 24 * 60 * 60 * 1000;

const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
};

export async function login(req: Request, res: Response) {
  try {
    const parsed = loginSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: "Valid email and password are required.",
      });
    }

    const { email, password } = parsed.data;

    const user = await User.findOne({
      email: email.trim().toLowerCase(),
    }).select("+passwordHash");

    if (!user || !user.passwordHash) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    let passwordValid = false;

    if (user.passwordHash.startsWith("$argon2")) {
      passwordValid = await argon2.verify(user.passwordHash, password);
    } else if (
      user.passwordHash.startsWith("$2a$") ||
      user.passwordHash.startsWith("$2b$") ||
      user.passwordHash.startsWith("$2y$")
    ) {
      passwordValid = await bcrypt.compare(password, user.passwordHash);
    }

    if (!passwordValid) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    if (user.status !== "active") {
      return res.status(403).json({
        success: false,
        message: "Your account is not active.",
      });
    }

    const secret = process.env.JWT_SECRET;

    if (!secret) {
      return res.status(500).json({
        success: false,
        message: "Authentication is not configured.",
      });
    }

    const token = jwt.sign(
      {
        role: user.role,
        organizationId: user.organization?.toString() ?? null,
      },
      secret,
      {
        subject: user.id,
        expiresIn: "24h",
        algorithm: "HS256",
      },
    );

    res.cookie(COOKIE_NAME, token, {
      ...cookieOptions,
      maxAge: SESSION_DURATION_MS,
    });

    user.lastLoginAt = new Date();
    await user.save();

    return res.json({
      success: true,
      message: "Login successful.",
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        status: user.status,
        organizationId: user.organization?.toString() ?? null,
      },
    });
  } catch (error) {
    console.error("Login error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to log in.",
    });
  }
}

export async function logout(_req: Request, res: Response) {
  res.clearCookie(COOKIE_NAME, cookieOptions);

  return res.json({
    success: true,
    message: "Logged out successfully.",
  });
}

export async function getMe(req: Request, res: Response) {
  if (!req.authUser) {
    return res.status(401).json({
      success: false,
      message: "Authentication required.",
    });
  }

  const user = await User.findById(req.authUser.id)
    .select("-passwordHash")
    .populate("organization", "name slug status");

  if (!user) {
    return res.status(404).json({
      success: false,
      message: "User not found.",
    });
  }

  return res.json({
    success: true,
    user,
  });
}
