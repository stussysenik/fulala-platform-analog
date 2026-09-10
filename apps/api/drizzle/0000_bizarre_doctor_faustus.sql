CREATE TABLE "achievements" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"icon" text NOT NULL,
	"category" text DEFAULT 'ordering' NOT NULL,
	"threshold" integer NOT NULL,
	"metric" text NOT NULL,
	"points_reward" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "canvas_docs" (
	"slug" text PRIMARY KEY NOT NULL,
	"doc" text NOT NULL,
	"published" boolean DEFAULT false NOT NULL,
	"updated_at" bigint NOT NULL,
	"store_id" text
);
--> statement-breakpoint
CREATE TABLE "categories" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"display_name" text NOT NULL,
	"display_name_local" text,
	"subtitle" text,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"store_id" text
);
--> statement-breakpoint
CREATE TABLE "catering_menus" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"min_order_amount" integer DEFAULT 0 NOT NULL,
	"delivery_radius" integer,
	"items" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "dining_tables" (
	"id" text PRIMARY KEY NOT NULL,
	"floor_id" text,
	"label" text NOT NULL,
	"seats" integer DEFAULT 2 NOT NULL,
	"status" text DEFAULT 'free' NOT NULL,
	"pos_x" double precision,
	"pos_y" double precision,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"store_id" text,
	"created_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "display_sections" (
	"id" text PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"config" jsonb DEFAULT '{}'::jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "event_packages" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"min_guests" integer DEFAULT 10 NOT NULL,
	"max_guests" integer DEFAULT 50 NOT NULL,
	"price_per_person" integer DEFAULT 0 NOT NULL,
	"deposit_required" integer DEFAULT 0 NOT NULL,
	"included_items" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "floor_plans" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"level" text,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"store_id" text,
	"created_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "gallery_images" (
	"id" text PRIMARY KEY NOT NULL,
	"title" text,
	"category" text DEFAULT 'food' NOT NULL,
	"url" text NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "game_profiles" (
	"id" text PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"xp" integer DEFAULT 0 NOT NULL,
	"level" integer DEFAULT 1 NOT NULL,
	"streak" integer DEFAULT 0 NOT NULL,
	"orders_placed" integer DEFAULT 0 NOT NULL,
	"achievements" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" bigint NOT NULL,
	"updated_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "layouts" (
	"id" text PRIMARY KEY NOT NULL,
	"page_type" text DEFAULT 'display' NOT NULL,
	"layout_type" text DEFAULT 'standard-list' NOT NULL,
	"config" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"is_active" boolean DEFAULT false NOT NULL,
	"created_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ledger_head" (
	"order_id" text PRIMARY KEY NOT NULL,
	"hash" text NOT NULL,
	"updated_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "login_attempts" (
	"id" text PRIMARY KEY NOT NULL,
	"email" text,
	"ip" text,
	"success" boolean DEFAULT false NOT NULL,
	"created_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "member_transactions" (
	"id" text PRIMARY KEY NOT NULL,
	"member_id" text NOT NULL,
	"store_id" text,
	"type" text NOT NULL,
	"points_delta" integer DEFAULT 0 NOT NULL,
	"amount" integer,
	"order_id" text,
	"description" text,
	"actor" text NOT NULL,
	"at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "members" (
	"id" text PRIMARY KEY NOT NULL,
	"card_uid" text NOT NULL,
	"store_id" text,
	"name" text,
	"email" text,
	"phone" text,
	"avatar_emoji" text DEFAULT '🥟',
	"points" integer DEFAULT 0 NOT NULL,
	"lifetime_points" integer DEFAULT 0 NOT NULL,
	"tier" text DEFAULT 'dough' NOT NULL,
	"visits" integer DEFAULT 0 NOT NULL,
	"streak" integer DEFAULT 0 NOT NULL,
	"last_visit" bigint,
	"achievements" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"preferences" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"payment_method_id" text,
	"nfc_token" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" bigint NOT NULL,
	"updated_at" bigint NOT NULL,
	CONSTRAINT "members_card_uid_unique" UNIQUE("card_uid")
);
--> statement-breakpoint
CREATE TABLE "menu_audit" (
	"id" text PRIMARY KEY NOT NULL,
	"at" bigint NOT NULL,
	"actor_id" text NOT NULL,
	"actor_role" text NOT NULL,
	"actor_name" text,
	"entity_type" text NOT NULL,
	"entity_id" text NOT NULL,
	"action" text NOT NULL,
	"before_json" text,
	"after_json" text,
	"prev_hash" text NOT NULL,
	"hash" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "menu_audit_head" (
	"singleton" integer PRIMARY KEY NOT NULL,
	"hash" text NOT NULL,
	"updated_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "menu_items" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"price" integer NOT NULL,
	"category_id" text NOT NULL,
	"is_available" boolean DEFAULT true NOT NULL,
	"archived_at" bigint,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"image_url" text,
	"allergens" jsonb,
	"name_local" text,
	"name_chinese" text,
	"name_german" text,
	"signature_emoji" text,
	"quantity" text,
	"is_sweet" boolean,
	"is_featured" boolean,
	"is_gluten_free" boolean,
	"portion_grams" integer,
	"serving_size" text,
	"price_tiers" jsonb,
	"item_code" text,
	"option_groups" jsonb,
	"dietary_tags" jsonb,
	"department" text,
	"variants" jsonb,
	"store_id" text,
	"created_at" bigint NOT NULL,
	"updated_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "order_counters" (
	"id" text PRIMARY KEY NOT NULL,
	"day_key" text NOT NULL,
	"channel" text DEFAULT 'main' NOT NULL,
	"counter" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "order_ledger" (
	"id" text PRIMARY KEY NOT NULL,
	"order_id" text NOT NULL,
	"type" text NOT NULL,
	"status" text,
	"tender" text,
	"amount" integer,
	"note" text,
	"actor" text NOT NULL,
	"at" bigint NOT NULL,
	"prev_hash" text NOT NULL,
	"hash" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "order_lines" (
	"id" text PRIMARY KEY NOT NULL,
	"order_id" text NOT NULL,
	"menu_item_id" text NOT NULL,
	"name" text NOT NULL,
	"unit_price" integer NOT NULL,
	"quantity" integer NOT NULL,
	"options" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"note" text,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"department" text DEFAULT 'kitchen' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "orders" (
	"id" text PRIMARY KEY NOT NULL,
	"order_type" text NOT NULL,
	"fulfilment" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"channel" text DEFAULT 'main' NOT NULL,
	"table_token" text,
	"table_session_id" text,
	"day_key" text,
	"daily_number" integer,
	"customer_name" text,
	"customer_phone" text,
	"delivery_address" text,
	"fulfil_at" bigint,
	"subtotal" integer DEFAULT 0 NOT NULL,
	"tax" integer DEFAULT 0 NOT NULL,
	"total" integer DEFAULT 0 NOT NULL,
	"note" text,
	"created_by" text NOT NULL,
	"created_at" bigint NOT NULL,
	"due_at" bigint NOT NULL,
	"store_id" text
);
--> statement-breakpoint
CREATE TABLE "payments" (
	"id" text PRIMARY KEY NOT NULL,
	"order_id" text NOT NULL,
	"tender" text NOT NULL,
	"amount" integer NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"external_ref" text,
	"created_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "print_jobs" (
	"id" text PRIMARY KEY NOT NULL,
	"order_id" text,
	"job_type" text DEFAULT 'receipt' NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"payload" text,
	"attempts" integer DEFAULT 0 NOT NULL,
	"created_at" bigint NOT NULL,
	"completed_at" bigint
);
--> statement-breakpoint
CREATE TABLE "qr_codes" (
	"id" text PRIMARY KEY NOT NULL,
	"table_id" text,
	"token" text NOT NULL,
	"url" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" bigint NOT NULL,
	"rotated_at" bigint,
	CONSTRAINT "qr_codes_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "reservations" (
	"id" text PRIMARY KEY NOT NULL,
	"reservation_type" text DEFAULT 'table' NOT NULL,
	"guest_name" text NOT NULL,
	"phone" text NOT NULL,
	"email" text,
	"party_size" integer DEFAULT 2 NOT NULL,
	"date" text NOT NULL,
	"time_slot" text NOT NULL,
	"end_time" text,
	"event_type" text,
	"special_requests" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"table_id" text,
	"store_id" text,
	"created_at" bigint NOT NULL,
	"updated_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "school_meals" (
	"id" text PRIMARY KEY NOT NULL,
	"week_number" integer NOT NULL,
	"year" integer NOT NULL,
	"day_of_week" text NOT NULL,
	"items" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"price_per_meal" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"token" text NOT NULL,
	"expires_at" bigint NOT NULL,
	"created_at" bigint NOT NULL,
	CONSTRAINT "sessions_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "settings" (
	"key" text PRIMARY KEY NOT NULL,
	"value" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "stores" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"address" text,
	"phone" text,
	"timezone" text DEFAULT 'Europe/Prague' NOT NULL,
	"currency" text DEFAULT 'CZK' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"settings" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" bigint NOT NULL,
	"updated_at" bigint NOT NULL,
	CONSTRAINT "stores_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "table_sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"table_id" text,
	"token" text NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"day_key" text,
	"opened_at" bigint NOT NULL,
	"closed_at" bigint,
	CONSTRAINT "table_sessions_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "tv_screens" (
	"slug" text PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"subtitle" text,
	"default_category" text,
	"is_tv_screen" boolean DEFAULT true NOT NULL,
	"archived" boolean DEFAULT false NOT NULL,
	"season" text,
	"store_id" text,
	"created_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" text PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"name" text NOT NULL,
	"password_hash" text NOT NULL,
	"role" text DEFAULT 'waiter' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"store_id" text,
	"created_at" bigint NOT NULL,
	"updated_at" bigint NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "canvas_docs" ADD CONSTRAINT "canvas_docs_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "categories" ADD CONSTRAINT "categories_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dining_tables" ADD CONSTRAINT "dining_tables_floor_id_floor_plans_id_fk" FOREIGN KEY ("floor_id") REFERENCES "public"."floor_plans"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dining_tables" ADD CONSTRAINT "dining_tables_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "floor_plans" ADD CONSTRAINT "floor_plans_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ledger_head" ADD CONSTRAINT "ledger_head_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "member_transactions" ADD CONSTRAINT "member_transactions_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "member_transactions" ADD CONSTRAINT "member_transactions_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "members" ADD CONSTRAINT "members_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "menu_items" ADD CONSTRAINT "menu_items_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "menu_items" ADD CONSTRAINT "menu_items_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_ledger" ADD CONSTRAINT "order_ledger_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_lines" ADD CONSTRAINT "order_lines_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_table_session_id_table_sessions_id_fk" FOREIGN KEY ("table_session_id") REFERENCES "public"."table_sessions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "print_jobs" ADD CONSTRAINT "print_jobs_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "qr_codes" ADD CONSTRAINT "qr_codes_table_id_dining_tables_id_fk" FOREIGN KEY ("table_id") REFERENCES "public"."dining_tables"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reservations" ADD CONSTRAINT "reservations_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "table_sessions" ADD CONSTRAINT "table_sessions_table_id_dining_tables_id_fk" FOREIGN KEY ("table_id") REFERENCES "public"."dining_tables"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tv_screens" ADD CONSTRAINT "tv_screens_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_tables_floor" ON "dining_tables" USING btree ("floor_id","label");--> statement-breakpoint
CREATE INDEX "idx_tables_status" ON "dining_tables" USING btree ("status");--> statement-breakpoint
CREATE INDEX "idx_tables_active" ON "dining_tables" USING btree ("is_active");--> statement-breakpoint
CREATE INDEX "idx_disp_sections_slug" ON "display_sections" USING btree ("slug","sort_order");--> statement-breakpoint
CREATE INDEX "idx_floor_active" ON "floor_plans" USING btree ("is_active");--> statement-breakpoint
CREATE INDEX "idx_gallery_cat" ON "gallery_images" USING btree ("category");--> statement-breakpoint
CREATE INDEX "idx_layouts_page_type" ON "layouts" USING btree ("page_type");--> statement-breakpoint
CREATE INDEX "idx_login_email" ON "login_attempts" USING btree ("email","created_at");--> statement-breakpoint
CREATE INDEX "idx_tx_member" ON "member_transactions" USING btree ("member_id");--> statement-breakpoint
CREATE INDEX "idx_tx_at" ON "member_transactions" USING btree ("at");--> statement-breakpoint
CREATE INDEX "idx_members_card" ON "members" USING btree ("card_uid");--> statement-breakpoint
CREATE INDEX "idx_members_store" ON "members" USING btree ("store_id");--> statement-breakpoint
CREATE INDEX "idx_menu_audit_entity" ON "menu_audit" USING btree ("entity_type","entity_id");--> statement-breakpoint
CREATE INDEX "idx_menu_audit_actor" ON "menu_audit" USING btree ("actor_id");--> statement-breakpoint
CREATE INDEX "idx_menu_audit_at" ON "menu_audit" USING btree ("at");--> statement-breakpoint
CREATE INDEX "idx_menu_category" ON "menu_items" USING btree ("category_id");--> statement-breakpoint
CREATE INDEX "idx_menu_available" ON "menu_items" USING btree ("is_available","archived_at");--> statement-breakpoint
CREATE UNIQUE INDEX "idx_counter_day_channel" ON "order_counters" USING btree ("day_key","channel");--> statement-breakpoint
CREATE INDEX "idx_ledger_order" ON "order_ledger" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "idx_orders_status" ON "orders" USING btree ("status");--> statement-breakpoint
CREATE INDEX "idx_orders_due" ON "orders" USING btree ("due_at");--> statement-breakpoint
CREATE INDEX "idx_orders_session" ON "orders" USING btree ("table_session_id");--> statement-breakpoint
CREATE INDEX "idx_orders_day" ON "orders" USING btree ("day_key","daily_number");--> statement-breakpoint
CREATE INDEX "idx_orders_type_due" ON "orders" USING btree ("order_type","due_at");--> statement-breakpoint
CREATE INDEX "idx_print_status" ON "print_jobs" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "idx_print_order" ON "print_jobs" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "idx_qr_token" ON "qr_codes" USING btree ("token");--> statement-breakpoint
CREATE INDEX "idx_qr_table" ON "qr_codes" USING btree ("table_id","is_active");--> statement-breakpoint
CREATE INDEX "idx_res_date" ON "reservations" USING btree ("date","status");--> statement-breakpoint
CREATE INDEX "idx_res_phone" ON "reservations" USING btree ("phone");--> statement-breakpoint
CREATE INDEX "idx_school_meals_week" ON "school_meals" USING btree ("year","week_number");--> statement-breakpoint
CREATE INDEX "idx_sessions_token" ON "sessions" USING btree ("token");--> statement-breakpoint
CREATE INDEX "idx_sessions_user" ON "sessions" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "idx_sessions_expires" ON "sessions" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "idx_tbsession_table" ON "table_sessions" USING btree ("table_id","status");--> statement-breakpoint
CREATE INDEX "idx_tbsession_day" ON "table_sessions" USING btree ("day_key");--> statement-breakpoint
CREATE INDEX "idx_users_email" ON "users" USING btree ("email");--> statement-breakpoint
CREATE INDEX "idx_users_role" ON "users" USING btree ("role","is_active");