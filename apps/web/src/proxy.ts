import { clerkMiddleware } from "@clerk/nextjs/server";

// Protected resources perform their own auth checks. Keep Clerk middleware
// enabled for SDK request handling without relying on URL patterns for access.
export default clerkMiddleware();

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
