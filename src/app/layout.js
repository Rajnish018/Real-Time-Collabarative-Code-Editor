import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "../context/authcontext";
import { ThemeProvider } from "../context/themecontext";
import { ErrorBoundary } from "../components/ErrorBoundary";
import { Toaster } from "react-hot-toast";

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

export const metadata = {
  title: "CodeCollab — Collaborative Code Workspace",
  description: "Real-time collaborative code editor and room management workspace.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className="dark" data-palette="blue" suppressHydrationWarning>
      <body
        className={`${plusJakarta.variable} ${jetbrainsMono.variable} font-sans antialiased`}
      >
        <ErrorBoundary>
          <ThemeProvider>
            <AuthProvider>
              {children}
              <Toaster
                position="bottom-right"
                toastOptions={{
                  style: {
                    background: "#0f172a",
                    color: "#f8fafc",
                    border: "1px solid #1e293b",
                    fontSize: "13px",
                    borderRadius: "8px",
                  },
                }}
              />
            </AuthProvider>
          </ThemeProvider>
        </ErrorBoundary>
      </body>
    </html>
  );
}
