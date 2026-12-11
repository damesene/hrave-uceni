// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
  namespace App {
    // interface Error {}
    // interface Locals {}
    interface PageData {
      /** Where the header's back button leads; set by subject layouts, overridden below. */
      back?: import('$app/types').ResolvedPathname;
      /** Header line under the subject title (category, section); empty hides it. */
      subtitle?: string;
    }
    // interface PageState {}
    // interface Platform {}
  }
}

export {};
