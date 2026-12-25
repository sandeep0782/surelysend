import { NextRequest, NextResponse } from "next/server";


const BACKEND_URL = (
  process.env.INTERNAL_API_URL ||
  "http://127.0.0.1:6001/api"
).replace(/\/$/, "");

async function proxy(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  const { path } = await context.params;

  const isVoiceTest =
    path[0] === "voice-agents" &&
    ["test-session", "test-live-session"].includes(path.at(-1) || "");

  if (isVoiceTest && (
    request.method !== "POST" ||
    request.headers.get("sec-fetch-site") !== "same-origin" ||
    request.headers.get("origin") !== request.nextUrl.origin ||
    request.headers.get("x-voice-test") !== "1"
  )) {
    return NextResponse.json(
      { success: false, message: "Invalid voice test request." },
      { status: 403 },
    );
  }


  const url = new URL(
    `${BACKEND_URL}/${path.map(encodeURIComponent).join("/")}`,
  );

  url.search = request.nextUrl.search;

  const headers = new Headers();

  for (const name of ["content-type", "accept", "cookie", "x-hub-signature-256", "x-voice-test", "sec-fetch-site"]) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }

  try {
    const response = await fetch(url, {
      method: request.method,
      headers,
      body:
        request.method === "GET" || request.method === "HEAD"
          ? undefined
          : await request.arrayBuffer(),
      cache: "no-store",
      redirect: "manual",
    });

    const result = new NextResponse(response.body, {
      status: response.status,
    });

    const contentType = response.headers.get("content-type");
    if (contentType) {
      result.headers.set("content-type", contentType);
    }

    for (const cookie of response.headers.getSetCookie()) {
      result.headers.append("set-cookie", cookie);
    }

    result.headers.set("Cache-Control", "no-store");

    return result;
  } catch {
    return NextResponse.json(
      { success: false, message: "Backend unavailable" },
      { status: 502 },
    );
  }
}

export {
  proxy as GET,
  proxy as POST,
  proxy as PATCH,
  proxy as PUT,
  proxy as DELETE,
};
