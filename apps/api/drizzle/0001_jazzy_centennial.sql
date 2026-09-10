ALTER TABLE "menu_items" ADD COLUMN "vat_rate_override" integer;--> statement-breakpoint
ALTER TABLE "order_lines" ADD COLUMN "vat_rate" integer DEFAULT 1200 NOT NULL;--> statement-breakpoint
ALTER TABLE "order_lines" ADD COLUMN "line_subtotal" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "order_lines" ADD COLUMN "line_tax" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "order_lines" ADD COLUMN "line_total" integer DEFAULT 0 NOT NULL;