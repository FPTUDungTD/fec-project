"use client";

import React, { useState, useId } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CheckCircle2, Eye, EyeOff } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { apiFetch } from "@/lib/api";
import LanguageSwitcher from "./LanguageSwitcher";
import "./login.css";

interface ForgotResponse {
  message: string;
  email: string;
  sentViaSmtp: boolean;
  devPreviewCode?: string;
}

export default function ForgotPassword() {
  const { t } = useLanguage();

  const [step, setStep] = useState<"request" | "reset" | "done">("request");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [devCode, setDevCode] = useState<string | null>(null);

  const emailId = useId();
  const codeId = useId();
  const newPassId = useId();
  const confirmPassId = useId();

  const handleRequestCode = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setError("");

    const trimmed = email.trim();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!trimmed) {
      setError(t.auth.errors.emailRequired);
      return;
    }
    if (!emailRegex.test(trimmed)) {
      setError(t.auth.errors.emailInvalid);
      return;
    }

    setIsLoading(true);
    try {
      const res = await apiFetch<ForgotResponse>("/auth/forgot-password", {
        method: "POST",
        auth: false,
        body: JSON.stringify({ email: trimmed }),
      });
      setDevCode(res.devPreviewCode || null);
      setStep("reset");
    } catch (err) {
      setError(err instanceof Error ? err.message : t.auth.errors.forgotFailed);
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!code.trim() || code.trim().length < 6) {
      setError(t.auth.errors.codeRequired);
      return;
    }
    if (!newPassword) {
      setError(t.auth.errors.passwordRequired);
      return;
    }
    if (newPassword.length < 8) {
      setError(t.auth.errors.passwordPolicy);
      return;
    }
    if (newPassword !== confirmPassword) {
      setError(t.auth.errors.confirmPasswordMismatch);
      return;
    }

    setIsLoading(true);
    try {
      await apiFetch("/auth/reset-password", {
        method: "POST",
        auth: false,
        body: JSON.stringify({
          email: email.trim(),
          code: code.trim(),
          newPassword,
        }),
      });
      setStep("done");
    } catch (err) {
      setError(err instanceof Error ? err.message : t.auth.errors.resetFailed);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="login-wrapper">
      <div className="login-card">
        <div className="auth-topbar">
          <Link href="/login" className="auth-back-link">
            <ArrowLeft size={15} strokeWidth={2.2} />
            <span>{t.auth.backToLogin}</span>
          </Link>
          <LanguageSwitcher theme="light" />
        </div>

        {step === "done" ? (
          <div style={{ textAlign: "center", padding: "0.75rem 0" }}>
            <CheckCircle2
              size={48}
              color="#059669"
              strokeWidth={1.8}
              style={{ margin: "0 auto 0.85rem" }}
            />
            <header className="login-header" style={{ marginBottom: "1.25rem" }}>
              <h1>{t.auth.resetSuccessTitle}</h1>
              <p>{t.auth.resetSuccessDesc}</p>
            </header>
            <Link
              href="/login"
              className="login-btn"
              style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8, textDecoration: "none" }}
            >
              <span>{t.auth.loginBtn}</span>
              <ArrowRight size={17} strokeWidth={2.2} />
            </Link>
          </div>
        ) : step === "request" ? (
          <>
            <header className="login-header">
              <h1>{t.auth.forgotTitle}</h1>
              <p>{t.auth.forgotSubtitle}</p>
            </header>

            {error && <div className="login-alert error">{error}</div>}

            <form className="login-form" onSubmit={handleRequestCode} noValidate>
              <div className="form-group">
                <label htmlFor={emailId}>{t.auth.emailLabel}</label>
                <input
                  id={emailId}
                  type="email"
                  placeholder={t.auth.emailPlaceholder}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  required
                />
              </div>

              <button type="submit" className="login-btn" disabled={isLoading}>
                {isLoading ? (
                  <div className="spinner-wrapper">
                    <span className="spinner" />
                    <span>{t.auth.sendingCode}</span>
                  </div>
                ) : (
                  <div className="login-btn-content">
                    <span>{t.auth.sendCodeBtn}</span>
                    <ArrowRight size={17} strokeWidth={2.2} />
                  </div>
                )}
              </button>
            </form>
          </>
        ) : (
          <>
            <header className="login-header">
              <h1>{t.auth.resetTitle}</h1>
              <p>{t.auth.resetSubtitle}</p>
            </header>

            {devCode && (
              <div className="login-alert info">
                {t.auth.devCodeNotice} <strong style={{ letterSpacing: 2 }}>{devCode}</strong>
              </div>
            )}

            {error && <div className="login-alert error">{error}</div>}

            <form className="login-form" onSubmit={handleResetPassword} noValidate>
              <div className="form-group">
                <div className="form-label-row">
                  <label htmlFor={codeId}>{t.auth.codeLabel}</label>
                  <button
                    type="button"
                    className="forgot-link"
                    style={{ background: "none", border: "none", cursor: "pointer" }}
                    onClick={() => handleRequestCode()}
                    disabled={isLoading}
                  >
                    {t.auth.resendCode}
                  </button>
                </div>
                <input
                  id={codeId}
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder={t.auth.codePlaceholder}
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor={newPassId}>{t.auth.newPasswordLabel}</label>
                <div className="password-input-wrapper">
                  <input
                    id={newPassId}
                    type={showPassword ? "text" : "password"}
                    placeholder={t.auth.passwordHintPlaceholder}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    autoComplete="new-password"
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
              </div>

              <div className="form-group">
                <label htmlFor={confirmPassId}>{t.auth.confirmNewPasswordLabel}</label>
                <input
                  id={confirmPassId}
                  type={showPassword ? "text" : "password"}
                  placeholder={t.auth.confirmPasswordPlaceholder}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  autoComplete="new-password"
                  required
                />
              </div>

              <button type="submit" className="login-btn" disabled={isLoading}>
                {isLoading ? (
                  <div className="spinner-wrapper">
                    <span className="spinner" />
                    <span>{t.auth.resetting}</span>
                  </div>
                ) : (
                  <div className="login-btn-content">
                    <span>{t.auth.resetBtn}</span>
                    <ArrowRight size={17} strokeWidth={2.2} />
                  </div>
                )}
              </button>
            </form>
          </>
        )}

        <footer className="login-footer">
          {t.auth.haveAccount} <Link href="/login">{t.auth.loginLink}</Link>
        </footer>
      </div>
    </div>
  );
}
