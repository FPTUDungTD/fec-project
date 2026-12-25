import { NextRequest, NextResponse } from "next/server";

export interface NavRouteItem {
  path: string;
  label: string;
  description: string;
}

interface NavigatorRequestBody {
  message?: string;
  locale?: string;
  role?: string;
  currentPath?: string;
  recruitmentOpen?: boolean;
  history?: Array<{ role: "user" | "assistant"; content: string }>;
}

interface NavigatorResponseBody {
  reply: string;
  autoNavigate: boolean;
  targetPath: string | null;
  suggestions: NavRouteItem[];
  provider: "GEMINI" | "BUILTIN_FALLBACK";
  model?: string;
  fallbackReason?: "MISSING_KEY" | "API_ERROR";
}

const DEFAULT_GEMINI_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.8-flash",
  "gemini-2.5-flash-lite",
];

let cachedDiscoveredModels: string[] = [];
let cachedDiscoveredAt = 0;
const DISCOVERY_CACHE_MS = 30 * 60 * 1000;

async function discoverAvailableGeminiModels(apiKey: string): Promise<string[]> {
  const now = Date.now();
  if (cachedDiscoveredModels.length > 0 && now - cachedDiscoveredAt < DISCOVERY_CACHE_MS) {
    return cachedDiscoveredModels;
  }
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`,
      { signal: AbortSignal.timeout(8000) }
    );
    if (!res.ok) return [];
    const data = await res.json();
    const rawModels: Array<{ name?: string; supportedGenerationMethods?: string[] }> = Array.isArray(
      data?.models
    )
      ? data.models
      : [];

    const flashModels: string[] = [];
    const otherModels: string[] = [];
    for (const m of rawModels) {
      if (!m?.name || !Array.isArray(m.supportedGenerationMethods)) continue;
      if (!m.supportedGenerationMethods.includes("generateContent")) continue;
      const id = m.name.replace(/^models\//, "").trim();
      const lower = id.toLowerCase();
      if (!lower.startsWith("gemini-")) continue;
      if (
        lower.includes("embedding") ||
        lower.includes("imagen") ||
        lower.includes("veo") ||
        lower.includes("tts") ||
        lower.includes("audio") ||
        lower.includes("robotics") ||
        lower.includes("computer-use")
      ) {
        continue;
      }
      if (lower.includes("flash")) {
        flashModels.push(id);
      } else {
        otherModels.push(id);
      }
    }
    flashModels.sort().reverse();
    otherModels.sort().reverse();
    const merged = [...flashModels, ...otherModels].slice(0, 6);
    if (merged.length > 0) {
      cachedDiscoveredModels = merged;
      cachedDiscoveredAt = now;
    }
    return merged;
  } catch {
    return [];
  }
}

function extractGeminiResponseText(data: unknown): string | undefined {
  const candidates = (data as { candidates?: Array<{ content?: { parts?: Array<{ text?: string; thought?: boolean }> } }> })?.candidates;
  const parts = candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts) || parts.length === 0) return undefined;
  let fallback: string | undefined;
  for (const part of parts) {
    if (typeof part?.text !== "string" || !part.text.trim()) continue;
    if (!part.thought) return part.text;
    if (!fallback) fallback = part.text;
  }
  return fallback;
}

function buildAllowedRoutes(
  lang: "vi" | "en",
  role: string,
  isClubMember: boolean,
  isStaff: boolean,
  isLoggedIn: boolean,
  recruitmentOpen: boolean
): NavRouteItem[] {
  const vi = lang === "vi";
  const routes: NavRouteItem[] = [
    {
      path: "/",
      label: vi ? "Trang chủ" : "Home",
      description: vi
        ? "Trang giới thiệu tổng quan Câu lạc bộ Tiếng Anh FEC"
        : "FEC homepage overview & highlights",
    },
    {
      path: "/event",
      label: vi ? "Sự kiện & Workshop" : "Events & Workshops",
      description: vi
        ? "Xem lịch sự kiện, workshop và đăng ký nhận vé QR"
        : "Browse workshops and register for QR event tickets",
    },
    {
      path: "/activity",
      label: vi ? "Hoạt động tiêu biểu" : "Signature Activities",
      description: vi
        ? "Training Class, Tour Guide, Share To Be Shared và Team building của FEC"
        : "Training Class, Tour Guide, Share To Be Shared & Team building",
    },
    {
      path: "/material",
      label: vi ? "Tài liệu học tập" : "Learning Materials",
      description: vi
        ? "Kho tài liệu ngữ pháp, từ vựng học thuật, IELTS, IT English"
        : "Grammar, Academic Vocabulary, IELTS & IT English resources",
    },
    {
      path: "/practice",
      label: vi ? "Luyện tập Quiz" : "Quiz Practice",
      description: vi
        ? "Làm bài trắc nghiệm & luyện viết chấm điểm tự động"
        : "Take English quizzes and essay practice tests",
    },
    {
      path: "/tutor",
      label: vi ? "Gia sư AI 24/7" : "24/7 AI English Tutor",
      description: vi
        ? "Hỏi đáp ngữ pháp, luyện nói và chữa bài viết tiếng Anh"
        : "Chat with AI English Tutor and review IELTS essays",
    },
    {
      path: "/verify",
      label: vi ? "Tra cứu chứng chỉ" : "Verify Certificate",
      description: vi
        ? "Xác thực mã chứng chỉ tham dự sự kiện FEC"
        : "Verify FEC event participation certificate codes",
    },
    {
      path: "/about",
      label: vi ? "Về chúng tôi" : "About FEC",
      description: vi
        ? "Hồ sơ giới thiệu FEC, sứ mệnh, 4 giá trị cốt lõi và cơ cấu 5 ban"
        : "FEC club profile, mission, 4 core values and organizational structure",
    },
  ];

  if (isLoggedIn) {
    routes.push({
      path: "/dashboard",
      label: vi ? "Tiến độ & Hồ sơ cá nhân" : "My Dashboard & Profile",
      description: vi
        ? "Xem điểm quiz, vé QR sự kiện, chứng chỉ và chỉnh sửa avatar"
        : "View quiz progress, QR tickets, certificates and profile",
    });
  } else {
    routes.push(
      {
        path: "/login",
        label: vi ? "Đăng nhập" : "Log In",
        description: vi
          ? "Đăng nhập vào tài khoản thành viên hoặc quản trị FEC"
          : "Log in to your FEC account",
      },
      {
        path: "/register",
        label: vi ? "Đăng ký tài khoản" : "Sign Up",
        description: vi
          ? "Tạo tài khoản mới để tham gia sự kiện và làm quiz"
          : "Create a new account to join events and quizzes",
      }
    );
  }

  if (!isClubMember && recruitmentOpen) {
    routes.push({
      path: "/apply",
      label: vi ? "Ứng tuyển thành viên" : "Apply to Join FEC",
      description: vi
        ? "Điền đơn đăng ký trở thành thành viên chính thức của FEC"
        : "Submit your application to become an FEC member",
    });
  }

  if (isStaff) {
    routes.push({
      path: "/admin",
      label: vi ? "Trang Quản trị (Admin)" : "Admin Console",
      description: vi
        ? "Quản lý thành viên, đơn tuyển quân, sự kiện, check-in QR và chứng chỉ"
        : "Manage members, recruitment, events, QR check-in & certificates",
    });
  }

  if (role === "ADMIN") {
    routes.push({
      path: "/admin/permissions",
      label: vi ? "Phân quyền hệ thống" : "Role Permissions",
      description: vi
        ? "Phân quyền vai trò ADMIN, ORGANIZER, MEMBER"
        : "Manage user roles and system permissions",
    });
  }

  return routes;
}

function buildSystemPrompt(
  lang: "vi" | "en",
  role: string,
  currentPath: string,
  isClubMember: boolean,
  recruitmentOpen: boolean,
  allowedRoutes: NavRouteItem[]
): string {
  const routeLines = allowedRoutes
    .map((r) => `- ${r.path} | ${r.label}: ${r.description}`)
    .join("\n");

  return [
    "You are FEC AI Navigation Assistant for the FPTU English Club (FEC) web application.",
    `Respond concisely, naturally, and helpfully in ${lang === "en" ? "English" : "Vietnamese"}.`,
    `User context: role=${role}, isClubMember=${isClubMember}, recruitmentOpen=${recruitmentOpen}, currentPath=${currentPath}.`,
    "Allowed pages (ONLY output paths from this exact list):",
    routeLines,
    "Instructions:",
    "1. If the user clearly wants to open or go to a specific page (e.g., 'mở trang sự kiện', 'tìm tài liệu IELTS', 'muốn làm quiz', 'vào admin', 'tra cứu chứng chỉ', 'xem tiến độ'), set autoNavigate=true and targetPath to that exact path.",
    "2. If the user asks an open-ended question (e.g., 'website có gì?', 'tôi nên bắt đầu từ đâu?'), set autoNavigate=false, targetPath=null, and include 2-4 helpful destinations in suggestions.",
    "3. If the user asks to apply/join club (/apply) while isClubMember=true, politely remind them they are already an official member and suggest /dashboard or /event instead (never output /apply).",
    "4. If the user asks for /admin while role is not ADMIN or ORGANIZER, politely explain it is restricted to club admins/organizers.",
    "5. Never show raw URL paths (such as /event, /material, /practice, /admin) inside the reply text — always refer to pages by their natural display label.",
    "6. Always return valid JSON ONLY matching this exact schema:",
    '{"reply":"string","autoNavigate":boolean,"targetPath":"string or null","suggestions":[{"path":"string","label":"string","description":"string"}]}',
  ].join("\n");
}

function stripJsonCodeFences(raw: string): string {
  return raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
}

async function callGeminiNavigator(
  apiKey: string,
  systemPrompt: string,
  message: string,
  history: Array<{ role: "user" | "assistant"; content: string }>,
  routeLookup: Map<string, NavRouteItem>
): Promise<NavigatorResponseBody | null> {
  const configuredModel = process.env.GEMINI_MODEL?.trim();
  const primaryModels = Array.from(
    new Set([configuredModel, ...DEFAULT_GEMINI_MODELS].filter(Boolean) as string[])
  );

  const sanitizedHistory = (history || [])
    .slice(-6)
    .filter((m) => m && typeof m.content === "string" && m.content.trim());

  // Avoid duplicate trailing user message if client already appended current message to history
  const trimmedMsg = message.trim();
  if (
    sanitizedHistory.length > 0 &&
    sanitizedHistory[sanitizedHistory.length - 1].role === "user" &&
    sanitizedHistory[sanitizedHistory.length - 1].content.trim() === trimmedMsg
  ) {
    sanitizedHistory.pop();
  }

  const recentTurns = sanitizedHistory.map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.content.trim().slice(0, 500) }],
  }));

  recentTurns.push({
    role: "user",
    parts: [{ text: trimmedMsg }],
  });

  const tryModels = async (models: string[]): Promise<NavigatorResponseBody | null> => {
    for (const model of models) {
      try {
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          model
        )}:generateContent?key=${encodeURIComponent(apiKey)}`;

        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            systemInstruction: {
              parts: [{ text: systemPrompt }],
            },
            contents: recentTurns,
            generationConfig: {
              temperature: 0.2,
              responseMimeType: "application/json",
            },
          }),
          signal: AbortSignal.timeout(15000),
        });

        if (!res.ok) {
          continue;
        }

        const data = await res.json();
        const rawText = extractGeminiResponseText(data);
        if (!rawText) continue;

        const parsed = JSON.parse(stripJsonCodeFences(rawText));
        const reply = typeof parsed?.reply === "string" ? parsed.reply.trim() : "";
        if (!reply) continue;

        let targetPath =
          typeof parsed?.targetPath === "string" ? parsed.targetPath.trim() : null;
        let autoNavigate = Boolean(parsed?.autoNavigate);

        if (!targetPath || !routeLookup.has(targetPath)) {
          targetPath = null;
          autoNavigate = false;
        }

        const seen = new Set<string>();
        const validSuggestions: NavRouteItem[] = [];
        if (Array.isArray(parsed?.suggestions)) {
          for (const item of parsed.suggestions) {
            const p = typeof item?.path === "string" ? item.path.trim() : "";
            const meta = routeLookup.get(p);
            if (meta && !seen.has(p)) {
              seen.add(p);
              validSuggestions.push({
                path: p,
                label:
                  typeof item?.label === "string" && item.label.trim()
                    ? item.label.trim()
                    : meta.label,
                description:
                  typeof item?.description === "string" && item.description.trim()
                    ? item.description.trim()
                    : meta.description,
              });
            }
          }
        }

        if (targetPath && !seen.has(targetPath)) {
          const meta = routeLookup.get(targetPath)!;
          validSuggestions.unshift(meta);
        }

        return {
          reply,
          autoNavigate,
          targetPath,
          suggestions: validSuggestions.slice(0, 4),
          provider: "GEMINI",
          model,
        };
      } catch {
        // Try next model
      }
    }
    return null;
  };

  const primaryResult = await tryModels(primaryModels);
  if (primaryResult) {
    return primaryResult;
  }

  const triedSet = new Set(primaryModels);
  const discovered = (await discoverAvailableGeminiModels(apiKey)).filter((m) => !triedSet.has(m));
  if (discovered.length > 0) {
    return tryModels(discovered);
  }

  return null;
}

function buildLocalFallback(
  message: string,
  lang: "vi" | "en",
  isClubMember: boolean,
  isStaff: boolean,
  isLoggedIn: boolean,
  recruitmentOpen: boolean,
  routeLookup: Map<string, NavRouteItem>
): NavigatorResponseBody {
  const vi = lang === "vi";
  const lower = message.toLowerCase();
  let target: string | null = null;
  let reply: string | null = null;

  if (
    lower.includes("phân quyền") ||
    lower.includes("permission") ||
    lower.includes("vai trò")
  ) {
    if (routeLookup.has("/admin/permissions")) {
      target = "/admin/permissions";
      reply = vi
        ? "Mình đang mở trang Phân quyền hệ thống cho Admin."
        : "Opening Role Permissions for Admin.";
    } else {
      reply = vi
        ? "Trang Phân quyền hệ thống chỉ dành cho tài khoản ADMIN."
        : "Role Permissions is only available to ADMIN accounts.";
    }
  } else if (
    lower.includes("admin") ||
    lower.includes("quản trị") ||
    lower.includes("điểm danh") ||
    lower.includes("check-in") ||
    lower.includes("quét qr") ||
    lower.includes("duyệt đơn")
  ) {
    if (isStaff && routeLookup.has("/admin")) {
      target = "/admin";
      reply = vi
        ? "Mình đang đưa bạn tới Trang Quản trị (Admin Console) để quản lý CLB và điểm danh QR."
        : "Taking you to the Admin Console now.";
    } else {
      reply = vi
        ? "Trang Quản trị chỉ dành cho Ban Chủ nhiệm (ADMIN) và Ban Tổ chức (ORGANIZER). Bạn có thể xem Sự kiện hoặc Tiến độ cá nhân nhé!"
        : "The Admin Console is restricted to Club Admins and Organizers.";
    }
  } else if (
    lower.includes("ứng tuyển") ||
    lower.includes("tuyển thành viên") ||
    lower.includes("gia nhập") ||
    lower.includes("apply")
  ) {
    if (isClubMember) {
      target = isStaff ? "/admin" : "/dashboard";
      reply = vi
        ? "Bạn đã là thành viên chính thức của FEC rồi nên không cần nộp đơn ứng tuyển nữa! Mình đưa bạn tới bảng điều khiển của bạn nhé."
        : "You are already an official FEC member! Taking you to your dashboard instead.";
    } else if (recruitmentOpen && routeLookup.has("/apply")) {
      target = "/apply";
      reply = vi
        ? "Cổng tuyển quân FEC đang mở! Mình đang chuyển bạn tới trang Ứng tuyển thành viên."
        : "Recruitment is open! Taking you to the Apply page.";
    } else {
      target = "/event";
      reply = vi
        ? "Hiện đợt tuyển thành viên đang tạm đóng. Bạn có thể xem và tham gia các Sự kiện công khai của FEC nhé!"
        : "Member recruitment is currently closed. Check out our upcoming public events!";
    }
  } else if (
    lower.includes("sự kiện") ||
    lower.includes("workshop") ||
    lower.includes("event") ||
    lower.includes("vé")
  ) {
    target = "/event";
    reply = vi
      ? "Mình đang đưa bạn đến trang Sự kiện & Workshop của FEC để xem lịch và đăng ký vé QR."
      : "Taking you to FEC Events & Workshops.";
  } else if (
    lower.includes("hoạt động") ||
    lower.includes("activity") ||
    lower.includes("training") ||
    lower.includes("tour guide") ||
    lower.includes("share to be shared") ||
    lower.includes("team building")
  ) {
    target = "/activity";
    reply = vi
      ? "Đang chuyển đến trang Hoạt động tiêu biểu (Training Class, Tour Guide, Share To Be Shared, Team building)."
      : "Navigating to Signature Activities.";
  } else if (
    lower.includes("tài liệu") ||
    lower.includes("material") ||
    lower.includes("ngữ pháp") ||
    lower.includes("từ vựng") ||
    lower.includes("ielts")
  ) {
    target = "/material";
    reply = vi
      ? "Mình đang mở Kho Tài liệu học tập FEC cho bạn."
      : "Opening FEC Learning Materials.";
  } else if (
    lower.includes("quiz") ||
    lower.includes("luyện tập") ||
    lower.includes("bài test") ||
    lower.includes("practice") ||
    lower.includes("trắc nghiệm")
  ) {
    target = "/practice";
    reply = vi
      ? "Đang đưa bạn đến trang Luyện tập Quiz & Chấm điểm tự động."
      : "Taking you to Quiz Practice.";
  } else if (
    lower.includes("gia sư") ||
    lower.includes("tutor") ||
    lower.includes("chữa bài") ||
    lower.includes("writing") ||
    lower.includes("học tiếng anh")
  ) {
    target = "/tutor";
    reply = vi
      ? "Mình đang mở trang Gia sư AI 24/7 để hỗ trợ bạn học tiếng Anh và sửa bài viết."
      : "Opening the 24/7 AI English Tutor.";
  } else if (
    lower.includes("chứng chỉ") ||
    lower.includes("certificate") ||
    lower.includes("verify") ||
    lower.includes("tra cứu")
  ) {
    target = "/verify";
    reply = vi
      ? "Đang chuyển đến trang Tra cứu & Xác thực chứng chỉ FEC."
      : "Navigating to Certificate Verification.";
  } else if (
    lower.includes("về chúng tôi") ||
    lower.includes("giới thiệu") ||
    lower.includes("about") ||
    lower.includes("cơ cấu") ||
    lower.includes("ban chuyên") ||
    lower.includes("ban chủ nhiệm")
  ) {
    target = "/about";
    reply = vi
      ? "Đang mở trang Về chúng tôi — hồ sơ giới thiệu FEC, giá trị cốt lõi và cơ cấu tổ chức các ban."
      : "Opening the About FEC page.";
  } else if (
    lower.includes("tiến độ") ||
    lower.includes("hồ sơ") ||
    lower.includes("dashboard") ||
    lower.includes("avatar") ||
    lower.includes("điểm")
  ) {
    if (isLoggedIn && routeLookup.has("/dashboard")) {
      target = "/dashboard";
      reply = vi
        ? "Mình đang mở Bảng tiến độ & Hồ sơ cá nhân của bạn."
        : "Opening your personal Dashboard.";
    } else {
      target = "/login";
      reply = vi
        ? "Bạn cần đăng nhập để xem tiến độ cá nhân. Mình đang đưa bạn tới trang Đăng nhập nhé."
        : "Please log in to view your personal dashboard.";
    }
  } else if (lower.includes("đăng nhập") || lower.includes("login")) {
    target = isLoggedIn ? "/dashboard" : "/login";
    reply = isLoggedIn
      ? vi
        ? "Bạn đã đăng nhập rồi! Mình đưa bạn tới trang Tiến độ cá nhân nhé."
        : "You are already logged in! Taking you to your dashboard."
      : vi
        ? "Đang chuyển đến trang Đăng nhập."
        : "Taking you to Log In.";
  } else if (
    lower.includes("đăng ký") ||
    lower.includes("register") ||
    lower.includes("sign up")
  ) {
    target = isLoggedIn ? "/dashboard" : "/register";
    reply = isLoggedIn
      ? vi
        ? "Bạn đã đăng nhập tài khoản rồi! Mình mở trang Hồ sơ của bạn nhé."
        : "You are already signed in! Opening your dashboard."
      : vi
        ? "Đang chuyển đến trang Đăng ký tài khoản."
        : "Taking you to Sign Up.";
  } else if (lower.includes("trang chủ") || lower.includes("home")) {
    target = "/";
    reply = vi ? "Đang đưa bạn về Trang chủ FEC." : "Taking you back to the Home page.";
  }

  const defaultReply = vi
    ? "Mình là Trợ lý điều hướng AI của FEC! Bạn muốn tới trang nào? Chọn nhanh bên dưới hoặc nhắn rõ nhu cầu (VD: 'mở sự kiện', 'làm quiz', 'xem tài liệu IELTS') nhé."
    : "I'm the FEC AI Navigation Assistant! Where would you like to go? Pick a destination below or tell me what you're looking for.";

  const suggestions: NavRouteItem[] = [];
  if (target && routeLookup.has(target)) {
    suggestions.push(routeLookup.get(target)!);
  } else {
    const defaults = isStaff
      ? ["/admin", "/event", "/material", "/verify"]
      : isLoggedIn
        ? ["/dashboard", "/event", "/practice", "/tutor"]
        : recruitmentOpen
          ? ["/apply", "/event", "/material", "/about"]
          : ["/event", "/material", "/practice", "/about"];

    for (const p of defaults) {
      const item = routeLookup.get(p);
      if (item) suggestions.push(item);
    }
  }

  return {
    reply: reply ?? defaultReply,
    autoNavigate: Boolean(target),
    targetPath: target,
    suggestions,
    provider: "BUILTIN_FALLBACK",
  };
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as NavigatorRequestBody;
    const message = (body.message || "").trim();
    if (!message) {
      return NextResponse.json(
        { error: "Vui lòng nhập nội dung câu hỏi điều hướng." },
        { status: 400 }
      );
    }

    const lang: "vi" | "en" = body.locale === "en" ? "en" : "vi";
    const role = (body.role || "GUEST").toUpperCase();
    const currentPath = body.currentPath || "/";
    const recruitmentOpen = body.recruitmentOpen ?? true;
    const isStaff = role === "ADMIN" || role === "ORGANIZER";
    const isClubMember = isStaff || role === "MEMBER";
    const isLoggedIn = role !== "GUEST" && role !== "";

    const allowedRoutes = buildAllowedRoutes(
      lang,
      role,
      isClubMember,
      isStaff,
      isLoggedIn,
      recruitmentOpen
    );
    const routeLookup = new Map(allowedRoutes.map((r) => [r.path, r]));

    // 1. Primary: Call Gemini API directly from Next.js server if GEMINI_API_KEY is set
    const geminiApiKey = process.env.GEMINI_API_KEY?.trim();
    let attemptedGemini = false;
    if (geminiApiKey) {
      attemptedGemini = true;
      const systemPrompt = buildSystemPrompt(
        lang,
        role,
        currentPath,
        isClubMember,
        recruitmentOpen,
        allowedRoutes
      );
      const geminiResult = await callGeminiNavigator(
        geminiApiKey,
        systemPrompt,
        message,
        body.history || [],
        routeLookup
      );
      if (geminiResult) {
        return NextResponse.json(geminiResult);
      }
    }

    // 2. Secondary: Try Spring Boot backend (in case GEMINI_API_KEY is configured on backend)
    const backendApi = (
      process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080/api"
    ).replace(/\/+$/, "");
    try {
      const backendHeaders: Record<string, string> = {
        "Content-Type": "application/json",
      };
      const authHeader = req.headers.get("authorization");
      if (authHeader) {
        backendHeaders.Authorization = authHeader;
      }
      const backendRes = await fetch(`${backendApi}/public/ai/navigate`, {
        method: "POST",
        headers: backendHeaders,
        body: JSON.stringify({
          message,
          locale: lang,
          role,
          currentPath,
          recruitmentOpen,
        }),
        signal: AbortSignal.timeout(15000),
      });
      if (backendRes.ok) {
        const data = await backendRes.json();
        if (data && typeof data.reply === "string") {
          return NextResponse.json({
            ...data,
            fallbackReason:
              data.provider === "GEMINI"
                ? undefined
                : attemptedGemini
                  ? "API_ERROR"
                  : data.fallbackReason || "MISSING_KEY",
          });
        }
      }
    } catch {
      // Backend offline or unreachable -> proceed to local smart fallback
    }

    // 3. Built-in smart fallback
    const fallback = buildLocalFallback(
      message,
      lang,
      isClubMember,
      isStaff,
      isLoggedIn,
      recruitmentOpen,
      routeLookup
    );
    return NextResponse.json({
      ...fallback,
      fallbackReason: attemptedGemini ? "API_ERROR" : "MISSING_KEY",
    });
  } catch {
    return NextResponse.json(
      { error: "Không thể xử lý yêu cầu điều hướng AI." },
      { status: 500 }
    );
  }
}
