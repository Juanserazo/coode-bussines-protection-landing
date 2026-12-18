export const portalEnabled = import.meta.env.DEV || import.meta.env.PUBLIC_PORTAL_ENABLED === "true";
export const siteRoot = import.meta.env.BASE_URL.replace(/\/?$/, "/");
