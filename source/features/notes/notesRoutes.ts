import RandomNote from "@/features/notes/RandomNotePage";

export default {
  path: "/random-notes",
  // The notes are listed on the home page's Notes tab; the old list page
  // at /random-notes is redirected there by the worker.
  children: [{ path: "/:slug", component: RandomNote }],
};
