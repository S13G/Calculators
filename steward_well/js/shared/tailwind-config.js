// Shared by both calculator pages: Tailwind theme settings. Must load after the Tailwind script.
tailwind.config = {
  theme: {
    extend: {
      colors: {
        primary: "#6366f1",
        secondary: "#8b5cf6",
        accent: "#06b6d4",
        dark: "#0f172a",
        "dark-light": "#1e293b",
      },
      animation: {
        "fade-in": "fadeIn 0.5s ease-in-out",
        "slide-up": "slideUp 0.3s ease-out",
        "slide-down": "slideDown 0.3s ease-out",
        glow: "glow 2s ease-in-out infinite alternate",
      },
    },
  },
};
