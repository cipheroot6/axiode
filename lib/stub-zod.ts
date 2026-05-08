// Placeholder stub — replace with `import { z } from "zod"` once zod is installed
export const z = {
  string: () => ({
    min: () => ({ optional: () => ({}) }),
    email: () => ({}),
    optional: () => ({}),
  }),
  number: () => ({
    positive: () => ({}),
    int: () => ({}),
    optional: () => ({}),
  }),
  object: <T>(_shape: T) => _shape,
  enum: <T>(_values: T) => ({} as T),
};
