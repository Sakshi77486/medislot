import assert from "node:assert/strict";
import test from "node:test";
import { app } from "../src/app.js";
import { prisma } from "../src/config/prisma.js";

test("patient registration, login, protected session, and logout", async () => {
  const server = app.listen(0);
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const address = server.address();
  assert(address && typeof address === "object");
  const baseUrl = `http://127.0.0.1:${address.port}/api/v1/auth`;
  const email = `auth-test-${crypto.randomUUID()}@example.invalid`;
  const password = "SecurePassword123!";
  let userId: string | undefined;

  try {
    const register = await fetch(`${baseUrl}/register`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Requested-With": "MediSlot-Web",
      },
      body: JSON.stringify({
        accountType: "PATIENT",
        fullName: "Auth Test Patient",
        email,
        phone: `+91${String(Date.now()).slice(-10)}`,
        password,
        procedureName: "Knee replacement",
      }),
    });
    assert.equal(register.status, 201);

    const login = await fetch(`${baseUrl}/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Requested-With": "MediSlot-Web",
      },
      body: JSON.stringify({ email, password, rememberMe: false }),
    });
    assert.equal(login.status, 200);
    const loginPayload = (await login.json()) as {
      user: { id: string; role: string };
    };
    userId = loginPayload.user.id;
    assert.equal(loginPayload.user.role, "PATIENT");

    const cookie = login.headers.get("set-cookie")?.split(";")[0];
    assert.ok(cookie);

    const me = await fetch(`${baseUrl}/me`, {
      headers: { Cookie: cookie },
    });
    assert.equal(me.status, 200);

    const logout = await fetch(`${baseUrl}/logout`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Requested-With": "MediSlot-Web",
        Cookie: cookie,
      },
      body: "{}",
    });
    assert.equal(logout.status, 200);

    const revoked = await fetch(`${baseUrl}/me`, {
      headers: { Cookie: cookie },
    });
    assert.equal(revoked.status, 401);
  } finally {
    if (userId) {
      await prisma.user.delete({ where: { id: userId } });
    }
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

test("invalid login is rejected", async () => {
  const server = app.listen(0);
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const address = server.address();
  assert(address && typeof address === "object");

  try {
    const response = await fetch(
      `http://127.0.0.1:${address.port}/api/v1/auth/login`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "MediSlot-Web",
        },
        body: JSON.stringify({
          email: "missing-user@example.invalid",
          password: "InvalidPassword123!",
        }),
      }
    );
    assert.equal(response.status, 401);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});
