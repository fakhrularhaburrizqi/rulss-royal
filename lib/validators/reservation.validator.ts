import { z } from "zod";

export const MAX_RESERVATION_NAME = 80;
export const MAX_RESERVATION_NOTES = 500;
export const MAX_PARTY_SIZE = 50;
export const MAX_CUSTOMER_PHONE = 16;

const idSchema = z.string().trim().min(1, "ID wajib diisi");

const customerNameSchema = z
  .string()
  .trim()
  .min(2, "Nama minimal 2 karakter")
  .max(MAX_RESERVATION_NAME, `Nama maksimal ${MAX_RESERVATION_NAME} karakter`);

const customerPhoneSchema = z
  .string()
  .trim()
  .transform((value) => value.replace(/[\s-]/g, ""))
  .refine((value) => /^\+?\d{9,15}$/.test(value), {
    message: "Nomor WhatsApp tidak valid (9 sampai 15 digit)",
  });

const partySizeSchema = z
  .number({ invalid_type_error: "Jumlah tamu harus berupa angka" })
  .int("Jumlah tamu harus bilangan bulat")
  .min(1, "Jumlah tamu minimal 1")
  .max(MAX_PARTY_SIZE, `Jumlah tamu maksimal ${MAX_PARTY_SIZE}`);

const reservationTimeSchema = z
  .string()
  .datetime({ message: "Waktu reservasi harus berformat ISO yang valid" })
  .refine((value) => new Date(value).getTime() > Date.now(), {
    message: "Waktu reservasi sudah lewat. Silakan pilih waktu di masa depan.",
  });

const notesSchema = z
  .string()
  .trim()
  .max(MAX_RESERVATION_NOTES, `Catatan maksimal ${MAX_RESERVATION_NOTES} karakter`)
  .optional()
  .transform((value) => (value === undefined || value === "" ? undefined : value));

export const reservationCreateSchema = z
  .object({
    outletId: idSchema.optional(),
    customerName: customerNameSchema,
    customerPhone: customerPhoneSchema,
    partySize: partySizeSchema,
    reservationTime: reservationTimeSchema,
    notes: notesSchema,
  })
  .strict();

export const RESERVATION_STATUS_FILTERS = [
  "ALL",
  "PENDING",
  "CONFIRMED",
  "SEATED",
  "CLOSED",
] as const;

export type ReservationStatusFilter = (typeof RESERVATION_STATUS_FILTERS)[number];

export const reservationListQuerySchema = z
  .object({
    outletId: idSchema,
    date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD")
      .optional(),
    status: z.enum(RESERVATION_STATUS_FILTERS, {
      errorMap: () => ({ message: "Filter status tidak valid." }),
    }).optional(),
  })
  .strict();

export const reservationActionSchema = z
  .object({
    outletId: idSchema,
    reservationId: idSchema,
    action: z.enum(["confirm", "checkin", "complete", "cancel"]),
    tableId: idSchema.optional(),
  })
  .strict();

export type ReservationCreateInput = z.infer<typeof reservationCreateSchema>;
export type ReservationListQueryInput = z.infer<typeof reservationListQuerySchema>;
export type ReservationActionInput = z.infer<typeof reservationActionSchema>;
