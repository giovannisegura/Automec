import { Redirect, Stack } from "expo-router";

import { useAuth } from "@/lib/auth";
import { needsLegalAcceptance } from "@/lib/legal";

export default function Layout() {
  const { profile } = useAuth();
  // La base de datos vuelve a comprobar el rol en cada acción.
  if (profile?.role !== "admin" || needsLegalAcceptance(profile))
    return <Redirect href="/" />;
  return <Stack screenOptions={{ headerShown: false }} />;
}
