import { useState, type FormEvent } from "react";
import { Brand } from "../components/Brand";
import { api, googleAuthUrl } from "../api/client";
import { ThemeToggle } from "../components/ThemeToggle";

type AuthMode = "login" | "register" | "forgot";

export function AuthPage({
  onLogin,
  notice,
  tokenAction: _tokenAction,
  dark,
  onToggleTheme,
}: {
  onLogin: (data: { email: string; password: string; otp?: string }) => Promise<{ mfaRequired?: true }>;
  notice?: string;
  tokenAction?: { kind: string; token: string } | null;
  dark: boolean;
  onToggleTheme: () => void;
}) {
  void _tokenAction;
  const [mode, setMode] = useState<AuthMode>("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [mfa, setMfa] = useState(false);
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");
  const message = notice || feedback;
  const noticeIsError = /indisponível|expirou|não foi possível|inválid|falha|erro/i.test(message);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPending(true);
    setError("");
    setFeedback("");
    try {
      if (mode === "register") {
        await api.register({ name, email, password });
        setMode("login");
        setPassword("");
        setFeedback("Conta criada. Confira seu e-mail para confirmar o acesso.");
      } else if (mode === "forgot") {
        await api.forgotPassword(email);
        setFeedback("Se este e-mail estiver cadastrado, enviaremos instruções de recuperação.");
      } else {
        const result = await onLogin({ email, password, ...(mfa ? { otp } : {}) });
        if (result.mfaRequired) {
          setMfa(true);
          setFeedback("Digite o código do seu autenticador para continuar.");
        }
      }
    } catch (submitError) {
      setError((submitError as Error).message);
    } finally {
      setPending(false);
    }
  };

  const title = mode === "register" ? "Crie sua conta" : mode === "forgot" ? "Recupere seu acesso" : "Entre na sua conta";
  const help =
    mode === "register"
      ? "Crie um acesso para compartilhar a rotina da sua família."
      : mode === "forgot"
        ? "Informe seu e-mail e enviaremos os próximos passos."
        : "Use seu e-mail, sua senha ou continue com o Google.";
  const submitLabel = mode === "register" ? "Criar conta" : mode === "forgot" ? "Enviar instruções" : mfa ? "Validar código" : "Entrar com e-mail";

  return (
    <main className="auth-shell">
      <section className="auth-intro">
        <Brand />
        <div className="auth-message">
          <p className="eyebrow">SUA FAMÍLIA EM UM SÓ LUGAR</p>
          <h1>Organize o que importa, juntos.</h1>
          <p>Uma central simples para tarefas, compras e compromissos da família.</p>
          <div className="auth-feature-list" aria-label="Recursos do FamilyHub">
            <span><i aria-hidden="true" />Agenda compartilhada</span>
            <span><i aria-hidden="true" />Listas de compras</span>
            <span><i aria-hidden="true" />Rotina da família</span>
          </div>
        </div>
        <small className="auth-photo-credit">A rotina fica mais leve quando é compartilhada.</small>
      </section>
      <section className="auth-card">
        <ThemeToggle dark={dark} onToggle={onToggleTheme} />
        <p className="eyebrow">SEU ESPAÇO EM FAMÍLIA</p>
        <h2>{title}</h2>
        <p className="auth-help">{help}</p>
        {message && <p className={`form-notice ${noticeIsError ? "auth-notice-error" : ""}`} role="status">{message}</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
        <form className="form-stack auth-form" onSubmit={submit}>
          {mode === "register" && <label>Nome completo<input name="name" autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} required minLength={2} /></label>}
          <label>E-mail<input name="email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
          {mode !== "forgot" && <label>Senha<input name="password" type="password" autoComplete={mode === "register" ? "new-password" : "current-password"} value={password} onChange={(event) => setPassword(event.target.value)} required minLength={8} /></label>}
          {mfa && mode === "login" && <label>Código de autenticação<input name="otp" inputMode="numeric" autoComplete="one-time-code" value={otp} onChange={(event) => setOtp(event.target.value)} required minLength={6} maxLength={6} /></label>}
          <button className="button button-primary" type="submit" disabled={pending}>{pending ? "Aguarde…" : submitLabel}</button>
        </form>
        {mode === "login" && !mfa && <button className="auth-secondary-link" type="button" onClick={() => setMode("forgot")}>Esqueci minha senha</button>}
        {mode === "forgot" && <button className="auth-secondary-link" type="button" onClick={() => setMode("login")}>Voltar para entrar</button>}
        {mode === "register" && <button className="auth-secondary-link" type="button" onClick={() => setMode("login")}>Já tenho uma conta</button>}
        {mode !== "register" && mode !== "forgot" && (
          <>
            <div className="auth-divider"><span>ou</span></div>
            <a className="google-auth-button" href={googleAuthUrl}><span aria-hidden="true">G</span>Continuar com Google</a>
            <button className="auth-secondary-link" type="button" onClick={() => setMode("register")}>Criar uma conta</button>
          </>
        )}
        <p className="subtitle">Seus dados de conta e rotina são usados para organizar sua família. Preferências e solicitações ficam na área Privacidade.</p>
      </section>
    </main>
  );
}
