import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.tsx";

// Global error handler for uncaught errors
window.onerror = (message, source, lineno, colno, error) => {
  console.error("[RentsNova] Global error:", { message, source, lineno, colno, error });
  return false;
};

// Global handler for unhandled promise rejections
window.onunhandledrejection = (event) => {
  console.error("[RentsNova] Unhandled promise rejection:", event.reason);
};

const rootElement = document.getElementById("root");
if (!rootElement) {
  throw new Error("Failed to find root element");
}

try {
  createRoot(rootElement).render(<App />);
} catch (error) {
  console.error("[RentsNova] Failed to render app:", error);
  rootElement.innerHTML = `
    <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100vh; font-family: system-ui;">
      <h1 style="color: #ef4444;">Application Error</h1>
      <p style="color: #666;">The application failed to start. Please try refreshing the page.</p>
      <button onclick="localStorage.clear(); location.reload();" style="margin-top: 20px; padding: 10px 20px; cursor: pointer;">
        Clear Data & Reload
      </button>
    </div>
  `;
}
