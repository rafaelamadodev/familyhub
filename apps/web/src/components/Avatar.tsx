import type { User } from "../api/client";
export function Avatar({ user, size = "default" }: { user: Pick<User, "name" | "photoUrl">; size?: "default" | "large" }) {
  const className = `avatar ${size === "large" ? "avatar-large" : ""}`;
  return user.photoUrl ? (
    <img
      className={className}
      src={user.photoUrl}
      alt={`Foto de ${user.name}`}
      width={size === "large" ? 76 : 32}
      height={size === "large" ? 76 : 32}
    />
  ) : (
    <span className={className}>{user.name.charAt(0).toUpperCase()}</span>
  );
}
