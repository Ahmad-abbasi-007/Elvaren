import { z } from "zod";

export const pakistanPhoneSchema = z
  .string()
  .trim()
  .regex(/^(?:\+92|0)3\d{9}$/, "Enter a valid Pakistani mobile number.")
  .transform((phone) => (phone.startsWith("+92") ? phone : `+92${phone.slice(1)}`));

export const provinceSchema = z.enum([
  "Punjab",
  "Sindh",
  "Khyber Pakhtunkhwa",
  "Balochistan",
  "Islamabad Capital Territory",
  "Gilgit-Baltistan",
  "Azad Jammu and Kashmir",
]);

export const registrationSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254),
  password: z.string().min(10).max(128),
  phone: pakistanPhoneSchema,
});

export const loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(128),
});

export const passwordResetSchema = z.object({
  email: z.string().trim().email().max(254),
});

export const passwordUpdateSchema = z.object({
  password: z.string().min(10).max(128),
});

export const profileUpdateSchema = z.object({
  full_name: z.string().trim().min(2).max(120).optional(),
  phone: pakistanPhoneSchema.optional(),
});

export const addressSchema = z.object({
  recipient_name: z.string().trim().min(2).max(120),
  phone: pakistanPhoneSchema,
  province: provinceSchema,
  city: z.string().trim().min(2).max(100),
  area: z.string().trim().min(2).max(120),
  address_line: z.string().trim().min(5).max(500),
  postal_code: z.string().trim().max(20).optional(),
  is_default: z.boolean().default(false),
});

export const cartItemSchema = z.object({
  variantId: z.string().uuid(),
  quantity: z.number().int().min(1).max(99),
});

export const cartQuantitySchema = z.object({
  variantId: z.string().uuid(),
  quantity: z.number().int().min(0).max(99),
});

export const checkoutSchema = z.object({
  customer: z.object({
    name: z.string().trim().min(2).max(120),
    email: z.string().trim().email().max(254),
    phone: pakistanPhoneSchema,
  }),
  shippingAddress: z.object({
    province: provinceSchema,
    city: z.string().trim().min(2).max(100),
    area: z.string().trim().min(2).max(120),
    address_line: z.string().trim().min(5).max(500),
    postal_code: z.string().trim().max(20).optional(),
  }),
  paymentMethod: z.enum(["cod", "manual_bank_transfer", "jazzcash", "easypaisa", "card"]),
  couponCode: z.string().trim().max(64).optional(),
});

export const productCreateSchema = z.object({
  category_id: z.string().uuid().nullable().optional(),
  name: z.string().trim().min(2).max(180),
  slug: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(180),
  description: z.string().max(10000).default(""),
  status: z.enum(["draft", "active", "archived"]).default("draft"),
  price_paisa: z.number().int().min(0),
  compare_at_price_paisa: z.number().int().min(0).nullable().optional(),
});

export const categoryCreateSchema = z.object({
  parent_id: z.string().uuid().nullable().optional(),
  name: z.string().trim().min(2).max(120),
  slug: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(120),
  description: z.string().max(2000).optional(),
  audience: z.enum(["men", "women", "kids"]),
  is_active: z.boolean().default(true),
  sort_order: z.number().int().min(0).default(0),
});

const couponFieldsSchema = z.object({
  code: z.string().trim().min(3).max(64).transform((code) => code.toUpperCase()),
  discount_type: z.enum(["percentage", "fixed"]),
  discount_value: z.number().int().positive(),
  minimum_subtotal_paisa: z.number().int().min(0).default(0),
  maximum_discount_paisa: z.number().int().positive().nullable().optional(),
  usage_limit: z.number().int().positive().nullable().optional(),
  starts_at: z.string().datetime().nullable().optional(),
  expires_at: z.string().datetime().nullable().optional(),
  is_active: z.boolean().default(false),
});

function validateCoupon(coupon: z.output<typeof couponFieldsSchema>, context: z.RefinementCtx) {
  if (coupon.discount_type === "percentage" && coupon.discount_value > 100) {
    context.addIssue({ code: "custom", path: ["discount_value"], message: "Percentage discounts cannot exceed 100%." });
  }
  if (coupon.starts_at && coupon.expires_at && Date.parse(coupon.starts_at) >= Date.parse(coupon.expires_at)) {
    context.addIssue({ code: "custom", path: ["expires_at"], message: "Expiry must be after the start time." });
  }
}

export const couponCreateSchema = couponFieldsSchema.superRefine(validateCoupon);
export const couponPatchSchema = couponFieldsSchema.partial().refine(
  (value) => Object.keys(value).length > 0,
  "At least one coupon field must be provided.",
);

export const orderStatusSchema = z.object({
  status: z.enum(["pending", "confirmed", "processing", "shipped", "delivered", "cancelled", "returned"]),
});

export type RegistrationInput = z.output<typeof registrationSchema>;
export type LoginInput = z.output<typeof loginSchema>;
export type AddressInput = z.output<typeof addressSchema>;
export type CheckoutInput = z.output<typeof checkoutSchema>;
export type ProductCreateInput = z.output<typeof productCreateSchema>;
export type OrderStatus = z.output<typeof orderStatusSchema>["status"];
