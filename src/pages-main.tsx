/// <reference types="vite/client" />
import { RouterProvider } from "@tanstack/react-router";
import { createRoot } from "react-dom/client";
import { createPagesRouter } from "./pages-router";
import "@fontsource-variable/inter";
import "@fontsource-variable/manrope";
import "@fontsource-variable/source-serif-4";
import "./app/globals.css";

const basepath = import.meta.env.BASE_URL.replace(/\/$/, "") || "/";
const router = createPagesRouter(basepath);
const root = document.getElementById("root");
if (root) createRoot(root).render(<RouterProvider router={router} />);
