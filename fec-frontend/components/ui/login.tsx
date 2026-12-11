"use client";

import React, { useState, useId, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Eye, EyeOff, ArrowRight, ArrowLeft, KeyRound } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { warmUpBackend } from "@/lib/api";
import LanguageSwitcher from "./LanguageSwitcher";
import "./login.css";

interface FormErrors {
  email?: string;
  password?: string;
}

export default function Login() {
  const router = useRouter();
  const { login } = useAuth();
  const { t, locale } = useLanguage();
  const [formData, setFormData] = useState({
    email: "",
    password: "",
    rememberMe: false,
  });

  const [errors, setErrors] = useState<FormErrors>({});
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isSlowRequest, setIsSlowRequest] = useState(false);
  const [serverError, setServerError] = useState("");

  // Pre-warm backend server (helps Render free-tier wake up while user types)
  useEffect(() => {
    warmUpBackend();
  }, []);

  const emailId = useId();
  const passwordId = useId();
  const rememberMeId = useId();

  const validateField = (name: string, value: string): string => {
    let msg = "";

    if (name === "email") {
      if (!value.trim()) {
        msg = t.auth.errors.emailRequired;
      }
    }

    if (name === "password") {
      if (!value) {
        msg = t.auth.errors.passwordRequired;
      } else if (value.length < 6) {
        msg = t.auth.errors.passwordMin6;
      }
    }

    setErrors((prev) => ({ ...prev, [name]: msg }));
    return msg;
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value, type, checked } = e.target;
    const val = type === "checkbox" ? checked : value;

    setFormData((prev) => ({ ...prev, [name]: val }));

    if (errors[name as keyof FormErrors]) {
      validateField(name, typeof val === "string" ? val : "");
    }
  };

  const fillDemo = (email: string, password: string) => {
    setFormData((prev) => ({ ...prev, email, password }));
    setErrors({});
    setServerError("");
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setServerError("");

    const emailError = validateField("email", formData.email);
    const passwordError = validateField("password", formData.password);

    if (emailError || passwordError) {
      return;
    }

    setIsLoading(true);
    setIsSlowRequest(false);
    const slowTimer = window.setTimeout(() => setIsSlowRequest(true), 3500);
    try {
      const loggedInUser = await login(formData.email, formData.password);
      const nextParam =
        typeof window !== "undefined"
          ? new URLSearchParams(window.location.search).get("next")
          : null;
      if (nextParam && nextParam.startsWith("/") && !nextParam.startsWith("//")) {
        router.push(nextParam);
      } else if (loggedInUser.role === "ADMIN" || loggedInUser.role === "ORGANIZER") {
        router.push("/admin");
      } else {
        router.push("/dashboard");
      }
    } catch (err) {
      setServerError(err instanceof Error ? err.message : t.auth.errors.loginFailed);
    } finally {
      window.clearTimeout(slowTimer);
      setIsSlowRequest(false);
      setIsLoading(false);
    }
  };

  return (
    <div className="login-wrapper">
      <div className="login-card">
        <div className="auth-topbar">
          <Link href="/" className="auth-back-link">
            <ArrowLeft size={15} strokeWidth={2.2} />
            <span>{t.auth.back}</span>
          </Link>
          <LanguageSwitcher theme="light" />
        </div>

        <header className="login-header">
          <h1>{t.auth.loginTitle}</h1>
          <p>{t.auth.loginSubtitle}</p>
        </header>

        {serverError && <div className="login-alert error">{serverError}</div>}

        <form className="login-form" onSubmit={handleSubmit} noValidate>
          <div className="form-group">
            <label htmlFor={emailId}>{t.auth.emailLabel}</label>
            <input
              type="email"
              id={emailId}
              name="email"
              placeholder={t.auth.emailPlaceholder}
              value={formData.email}
              onChange={handleChange}
              onBlur={(e) => validateField("email", e.target.value)}
              className={errors.email ? "input-error" : ""}
              autoComplete="email"
              required
            />
            {errors.email && <span className="field-hint error">{errors.email}</span>}
          </div>

          <div className="form-group">
            <div className="form-label-row">
              <label htmlFor={passwordId}>{t.auth.passwordLabel}</label>
              <Link href="/forgot-password" className="forgot-link">
                {t.auth.forgotPassword}
              </Link>
            </div>
            <div className="password-input-wrapper">
              <input
                type={showPassword ? "text" : "password"}
                id={passwordId}
                name="password"
                placeholder={t.auth.passwordPlaceholder}
                value={formData.password}
                onChange={handleChange}
                onBlur={(e) => validateField("password", e.target.value)}
                className={errors.password ? "input-error" : ""}
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                className="toggle-password-btn"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? t.auth.hidePassword : t.auth.showPassword}
                tabIndex={-1}
              >
                {showPassword ? <EyeOff size={18} strokeWidth={2} /> : <Eye size={18} strokeWidth={2} />}
              </button>
            </div>
            {errors.password && <span className="field-hint error">{errors.password}</span>}
          </div>

          <div className="login-options-row">
            <label htmlFor={rememberMeId} className="remember-me">
              <input
                type="checkbox"
                id={rememberMeId}
                name="rememberMe"
                checked={formData.rememberMe}
                onChange={handleChange}
              />
              <span>{t.auth.rememberMe}</span>
            </label>
          </div>

          <button type="submit" className="login-btn" disabled={isLoading}>
            {isLoading ? (
              <div className="spinner-wrapper">
                <span className="spinner" />
                <span>{t.auth.loggingIn}</span>
              </div>
            ) : (
              <div className="login-btn-content">
                <span>{t.auth.loginBtn}</span>
                <ArrowRight size={17} strokeWidth={2.2} />
              </div>
            )}
          </button>

          {isSlowRequest && (
            <p style={{ fontSize: "0.78rem", color: "#64748b", textAlign: "center", marginTop: "-4px" }}>
              {locale === "vi"
                ? "Máy chủ đang khởi động lại (có thể mất 20–40 giây ở lần đầu), vui lòng đợi..."
                : "Server is waking up (first request may take 20–40s), please wait..."}
            </p>
          )}
        </form>

        <div className="divider">
          <span>{t.auth.demoDivider}</span>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.5rem" }}>
          <button
            type="button"
            className="social-btn"
            style={{ fontSize: "0.78rem", padding: "0.55rem" }}
            onClick={() => fillDemo("admin@fec.fpt.edu.vn", "Admin@123")}
          >
            <KeyRound size={14} color="#dd2b2b" />
            <span>Admin</span>
          </button>
          <button
            type="button"
            className="social-btn"
            style={{ fontSize: "0.78rem", padding: "0.55rem" }}
            onClick={() => fillDemo("member@fec.fpt.edu.vn", "Member@123")}
          >
            <KeyRound size={14} color="#059669" />
            <span>Member</span>
          </button>
        </div>

        <footer className="login-footer">
          {t.auth.noAccount} <Link href="/register">{t.auth.signUpLink}</Link>
        </footer>
      </div>
    </div>
  );
}
