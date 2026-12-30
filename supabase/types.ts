
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "audit_events": {
                  Row: {
                    "action": string,"actor_id": string | null,"created_at": string,"entity_id": string | null,"entity_type": string,"id": number,"venue_id": string,"wedding_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"created_at"?: string,"entity_id"?: string | null,"entity_type": string,"id"?: never,"venue_id": string,"wedding_id"?: string | null
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"created_at"?: string,"entity_id"?: string | null,"entity_type"?: string,"id"?: never,"venue_id"?: string,"wedding_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "audit_events_venue_id_fkey"
      columns: ["venue_id"]
isOneToOne: false
      referencedRelation: "venues"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "audit_events_venue_id_wedding_id_fkey"
      columns: ["venue_id","wedding_id"]
isOneToOne: false
      referencedRelation: "weddings"
      referencedColumns: ["venue_id","id"]
    }
                  ]
                },"final_versions": {
                  Row: {
                    "id": string,"snapshot": NonNullable<Json>,"submitted_at": string,"submitted_by": string | null,"venue_id": string,"version_number": number,"wedding_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"snapshot": NonNullable<Json>,"submitted_at"?: string,"submitted_by"?: string | null,"venue_id": string,"version_number": number,"wedding_id": string
                  }
                  Update: {
                    "id"?: string,"snapshot"?: NonNullable<Json>,"submitted_at"?: string,"submitted_by"?: string | null,"venue_id"?: string,"version_number"?: number,"wedding_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "final_versions_venue_id_wedding_id_fkey"
      columns: ["venue_id","wedding_id"]
isOneToOne: false
      referencedRelation: "weddings"
      referencedColumns: ["venue_id","id"]
    }
                  ]
                },"guest_meal_choices": {
                  Row: {
                    "course_id": string,"guest_id": string,"item_id": string,"venue_id": string,"wedding_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "course_id": string,"guest_id": string,"item_id": string,"venue_id": string,"wedding_id": string
                  }
                  Update: {
                    "course_id"?: string,"guest_id"?: string,"item_id"?: string,"venue_id"?: string,"wedding_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "guest_meal_choices_venue_id_wedding_id_course_id_item_id_fkey"
      columns: ["venue_id","wedding_id","course_id","item_id"]
isOneToOne: false
      referencedRelation: "wedding_menu_items"
      referencedColumns: ["venue_id","wedding_id","course_id","item_id"]
    },{
      foreignKeyName: "guest_meal_choices_venue_id_wedding_id_guest_id_fkey"
      columns: ["venue_id","wedding_id","guest_id"]
isOneToOne: false
      referencedRelation: "guests"
      referencedColumns: ["venue_id","wedding_id","id"]
    }
                  ]
                },"guests": {
                  Row: {
                    "age_group": string,"allergy_text": string,"dietary_tags": (string)[],"household_id": string,"id": string,"name": string,"position": number,"rsvp": string,"venue_id": string,"wedding_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "age_group"?: string,"allergy_text"?: string,"dietary_tags"?: (string)[],"household_id": string,"id"?: string,"name": string,"position"?: number,"rsvp"?: string,"venue_id": string,"wedding_id": string
                  }
                  Update: {
                    "age_group"?: string,"allergy_text"?: string,"dietary_tags"?: (string)[],"household_id"?: string,"id"?: string,"name"?: string,"position"?: number,"rsvp"?: string,"venue_id"?: string,"wedding_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "guests_venue_id_wedding_id_household_id_fkey"
      columns: ["venue_id","wedding_id","household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["venue_id","wedding_id","id"]
    }
                  ]
                },"households": {
                  Row: {
                    "display_name": string,"id": string,"invited_to": string,"last_replied_at": string | null,"link_version": number,"venue_id": string,"version": number,"wedding_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "display_name": string,"id"?: string,"invited_to"?: string,"last_replied_at"?: string | null,"link_version"?: number,"venue_id": string,"version"?: number,"wedding_id": string
                  }
                  Update: {
                    "display_name"?: string,"id"?: string,"invited_to"?: string,"last_replied_at"?: string | null,"link_version"?: number,"venue_id"?: string,"version"?: number,"wedding_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "households_venue_id_wedding_id_fkey"
      columns: ["venue_id","wedding_id"]
isOneToOne: false
      referencedRelation: "weddings"
      referencedColumns: ["venue_id","id"]
    }
                  ]
                },"invitation_cards": {
                  Row: {
                    "address": string,"dress_code": string,"message": string,"note": string,"programme": NonNullable<Json>,"reception_address": string,"reception_time": string | null,"start_time": string | null,"venue_id": string,"version": number,"wedding_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string,"dress_code"?: string,"message"?: string,"note"?: string,"programme"?: NonNullable<Json>,"reception_address"?: string,"reception_time"?: string | null,"start_time"?: string | null,"venue_id": string,"version"?: number,"wedding_id": string
                  }
                  Update: {
                    "address"?: string,"dress_code"?: string,"message"?: string,"note"?: string,"programme"?: NonNullable<Json>,"reception_address"?: string,"reception_time"?: string | null,"start_time"?: string | null,"venue_id"?: string,"version"?: number,"wedding_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "invitation_cards_venue_id_wedding_id_fkey"
      columns: ["venue_id","wedding_id"]
isOneToOne: false
      referencedRelation: "weddings"
      referencedColumns: ["venue_id","id"]
    }
                  ]
                },"invitations": {
                  Row: {
                    "accepted_at": string | null,"accepted_by": string | null,"created_at": string,"created_by": string | null,"email": string,"expires_at": string,"id": string,"kind": string,"revoked_at": string | null,"role": string | null,"token_hash": string,"venue_id": string,"wedding_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_at"?: string | null,"accepted_by"?: string | null,"created_at"?: string,"created_by"?: string | null,"email": string,"expires_at": string,"id"?: string,"kind": string,"revoked_at"?: string | null,"role"?: string | null,"token_hash": string,"venue_id": string,"wedding_id"?: string | null
                  }
                  Update: {
                    "accepted_at"?: string | null,"accepted_by"?: string | null,"created_at"?: string,"created_by"?: string | null,"email"?: string,"expires_at"?: string,"id"?: string,"kind"?: string,"revoked_at"?: string | null,"role"?: string | null,"token_hash"?: string,"venue_id"?: string,"wedding_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "invitations_venue_id_fkey"
      columns: ["venue_id"]
isOneToOne: false
      referencedRelation: "venues"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invitations_venue_id_wedding_id_fkey"
      columns: ["venue_id","wedding_id"]
isOneToOne: false
      referencedRelation: "weddings"
      referencedColumns: ["venue_id","id"]
    }
                  ]
                },"layout_tables": {
                  Row: {
                    "id": string,"label": string,"rotation_degrees": number,"table_type_id": string,"venue_id": string,"wedding_id": string,"x_mm": number,"y_mm": number
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"label": string,"rotation_degrees"?: number,"table_type_id": string,"venue_id": string,"wedding_id": string,"x_mm": number,"y_mm": number
                  }
                  Update: {
                    "id"?: string,"label"?: string,"rotation_degrees"?: number,"table_type_id"?: string,"venue_id"?: string,"wedding_id"?: string,"x_mm"?: number,"y_mm"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "layout_tables_venue_id_table_type_id_fkey"
      columns: ["venue_id","table_type_id"]
isOneToOne: false
      referencedRelation: "table_types"
      referencedColumns: ["venue_id","id"]
    },{
      foreignKeyName: "layout_tables_venue_id_wedding_id_fkey"
      columns: ["venue_id","wedding_id"]
isOneToOne: false
      referencedRelation: "weddings"
      referencedColumns: ["venue_id","id"]
    }
                  ]
                },"menu_courses": {
                  Row: {
                    "id": string,"menu_id": string,"name": string,"position": number,"venue_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"menu_id": string,"name": string,"position": number,"venue_id": string
                  }
                  Update: {
                    "id"?: string,"menu_id"?: string,"name"?: string,"position"?: number,"venue_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "menu_courses_venue_id_menu_id_fkey"
      columns: ["venue_id","menu_id"]
isOneToOne: false
      referencedRelation: "menus"
      referencedColumns: ["venue_id","id"]
    }
                  ]
                },"menu_items": {
                  Row: {
                    "course_id": string,"description": string,"dietary_tags": (string)[],"id": string,"menu_id": string,"name": string,"position": number,"venue_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "course_id": string,"description"?: string,"dietary_tags"?: (string)[],"id"?: string,"menu_id": string,"name": string,"position"?: number,"venue_id": string
                  }
                  Update: {
                    "course_id"?: string,"description"?: string,"dietary_tags"?: (string)[],"id"?: string,"menu_id"?: string,"name"?: string,"position"?: number,"venue_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "menu_items_venue_id_menu_id_course_id_fkey"
      columns: ["venue_id","menu_id","course_id"]
isOneToOne: false
      referencedRelation: "menu_courses"
      referencedColumns: ["venue_id","menu_id","id"]
    }
                  ]
                },"menus": {
                  Row: {
                    "id": string,"name": string,"venue_id": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"name": string,"venue_id": string,"version"?: number
                  }
                  Update: {
                    "id"?: string,"name"?: string,"venue_id"?: string,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "menus_venue_id_fkey"
      columns: ["venue_id"]
isOneToOne: false
      referencedRelation: "venues"
      referencedColumns: ["id"]
    }
                  ]
                },"room_obstacles": {
                  Row: {
                    "id": string,"label": string,"length_mm": number,"room_id": string,"venue_id": string,"width_mm": number,"x_mm": number,"y_mm": number
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"label": string,"length_mm": number,"room_id": string,"venue_id": string,"width_mm": number,"x_mm": number,"y_mm": number
                  }
                  Update: {
                    "id"?: string,"label"?: string,"length_mm"?: number,"room_id"?: string,"venue_id"?: string,"width_mm"?: number,"x_mm"?: number,"y_mm"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "room_obstacles_venue_id_room_id_fkey"
      columns: ["venue_id","room_id"]
isOneToOne: false
      referencedRelation: "rooms"
      referencedColumns: ["venue_id","id"]
    }
                  ]
                },"rooms": {
                  Row: {
                    "id": string,"length_mm": number,"max_seated_guests": number,"name": string,"venue_id": string,"version": number,"width_mm": number
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"length_mm": number,"max_seated_guests": number,"name": string,"venue_id": string,"version"?: number,"width_mm": number
                  }
                  Update: {
                    "id"?: string,"length_mm"?: number,"max_seated_guests"?: number,"name"?: string,"venue_id"?: string,"version"?: number,"width_mm"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "rooms_venue_id_fkey"
      columns: ["venue_id"]
isOneToOne: false
      referencedRelation: "venues"
      referencedColumns: ["id"]
    }
                  ]
                },"seat_assignments": {
                  Row: {
                    "guest_id": string,"layout_table_id": string,"seat_number": number,"venue_id": string,"wedding_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "guest_id": string,"layout_table_id": string,"seat_number": number,"venue_id": string,"wedding_id": string
                  }
                  Update: {
                    "guest_id"?: string,"layout_table_id"?: string,"seat_number"?: number,"venue_id"?: string,"wedding_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "seat_assignments_venue_id_wedding_id_guest_id_fkey"
      columns: ["venue_id","wedding_id","guest_id"]
isOneToOne: false
      referencedRelation: "guests"
      referencedColumns: ["venue_id","wedding_id","id"]
    },{
      foreignKeyName: "seat_assignments_venue_id_wedding_id_layout_table_id_fkey"
      columns: ["venue_id","wedding_id","layout_table_id"]
isOneToOne: false
      referencedRelation: "layout_tables"
      referencedColumns: ["venue_id","wedding_id","id"]
    }
                  ]
                },"supply_items": {
                  Row: {
                    "amount": number,"basis": string,"category": string,"id": string,"name": string,"order_days_before": number,"per": number,"spare_percent": number,"supplier": string,"venue_id": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"basis": string,"category": string,"id"?: string,"name": string,"order_days_before": number,"per"?: number,"spare_percent"?: number,"supplier"?: string,"venue_id": string,"version"?: number
                  }
                  Update: {
                    "amount"?: number,"basis"?: string,"category"?: string,"id"?: string,"name"?: string,"order_days_before"?: number,"per"?: number,"spare_percent"?: number,"supplier"?: string,"venue_id"?: string,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "supply_items_venue_id_fkey"
      columns: ["venue_id"]
isOneToOne: false
      referencedRelation: "venues"
      referencedColumns: ["id"]
    }
                  ]
                },"table_types": {
                  Row: {
                    "id": string,"length_mm": number,"name": string,"quantity_owned": number,"seats": number,"shape": string,"venue_id": string,"width_mm": number
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"length_mm": number,"name": string,"quantity_owned": number,"seats": number,"shape": string,"venue_id": string,"width_mm": number
                  }
                  Update: {
                    "id"?: string,"length_mm"?: number,"name"?: string,"quantity_owned"?: number,"seats"?: number,"shape"?: string,"venue_id"?: string,"width_mm"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "table_types_venue_id_fkey"
      columns: ["venue_id"]
isOneToOne: false
      referencedRelation: "venues"
      referencedColumns: ["id"]
    }
                  ]
                },"venue_branding": {
                  Row: {
                    "accent_colour": string,"ceremony_photo_path": string | null,"cover_photo_path": string | null,"font": string,"logo_path": string | null,"primary_colour": string,"reception_photo_path": string | null,"venue_id": string,"welcome_text": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accent_colour"?: string,"ceremony_photo_path"?: string | null,"cover_photo_path"?: string | null,"font"?: string,"logo_path"?: string | null,"primary_colour"?: string,"reception_photo_path"?: string | null,"venue_id": string,"welcome_text"?: string
                  }
                  Update: {
                    "accent_colour"?: string,"ceremony_photo_path"?: string | null,"cover_photo_path"?: string | null,"font"?: string,"logo_path"?: string | null,"primary_colour"?: string,"reception_photo_path"?: string | null,"venue_id"?: string,"welcome_text"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "venue_branding_venue_id_fkey"
      columns: ["venue_id"]
isOneToOne: true
      referencedRelation: "venues"
      referencedColumns: ["id"]
    }
                  ]
                },"venue_details": {
                  Row: {
                    "details": NonNullable<Json>,"published_at": string,"venue_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "details": NonNullable<Json>,"published_at"?: string,"venue_id": string
                  }
                  Update: {
                    "details"?: NonNullable<Json>,"published_at"?: string,"venue_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "venue_details_venue_id_fkey"
      columns: ["venue_id"]
isOneToOne: true
      referencedRelation: "venues"
      referencedColumns: ["id"]
    }
                  ]
                },"venue_drafts": {
                  Row: {
                    "details": NonNullable<Json>,"venue_id": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "details": NonNullable<Json>,"venue_id": string,"version"?: number
                  }
                  Update: {
                    "details"?: NonNullable<Json>,"venue_id"?: string,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "venue_drafts_venue_id_fkey"
      columns: ["venue_id"]
isOneToOne: true
      referencedRelation: "venues"
      referencedColumns: ["id"]
    }
                  ]
                },"venue_members": {
                  Row: {
                    "created_at": string,"role": string,"user_id": string,"venue_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"role": string,"user_id": string,"venue_id": string
                  }
                  Update: {
                    "created_at"?: string,"role"?: string,"user_id"?: string,"venue_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "venue_members_venue_id_fkey"
      columns: ["venue_id"]
isOneToOne: false
      referencedRelation: "venues"
      referencedColumns: ["id"]
    }
                  ]
                },"venues": {
                  Row: {
                    "created_at": string,"id": string,"name": string,"slug": string,"time_zone": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"name": string,"slug": string,"time_zone"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"name"?: string,"slug"?: string,"time_zone"?: string
                  }
                  Relationships: [
                    
                  ]
                },"wedding_costs": {
                  Row: {
                    "created_at": string,"description": string,"due_date": string | null,"id": string,"quantity": number,"unit_price_cents": number,"venue_id": string,"version": number,"wedding_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"description": string,"due_date"?: string | null,"id"?: string,"quantity": number,"unit_price_cents": number,"venue_id": string,"version"?: number,"wedding_id": string
                  }
                  Update: {
                    "created_at"?: string,"description"?: string,"due_date"?: string | null,"id"?: string,"quantity"?: number,"unit_price_cents"?: number,"venue_id"?: string,"version"?: number,"wedding_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "wedding_costs_venue_id_wedding_id_fkey"
      columns: ["venue_id","wedding_id"]
isOneToOne: false
      referencedRelation: "weddings"
      referencedColumns: ["venue_id","id"]
    }
                  ]
                },"wedding_members": {
                  Row: {
                    "created_at": string,"user_id": string,"venue_id": string,"wedding_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"user_id": string,"venue_id": string,"wedding_id": string
                  }
                  Update: {
                    "created_at"?: string,"user_id"?: string,"venue_id"?: string,"wedding_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "wedding_members_venue_id_wedding_id_fkey"
      columns: ["venue_id","wedding_id"]
isOneToOne: false
      referencedRelation: "weddings"
      referencedColumns: ["venue_id","id"]
    }
                  ]
                },"wedding_menu_items": {
                  Row: {
                    "course_id": string,"item_id": string,"venue_id": string,"wedding_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "course_id": string,"item_id": string,"venue_id": string,"wedding_id": string
                  }
                  Update: {
                    "course_id"?: string,"item_id"?: string,"venue_id"?: string,"wedding_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "wedding_menu_items_venue_id_course_id_item_id_fkey"
      columns: ["venue_id","course_id","item_id"]
isOneToOne: false
      referencedRelation: "menu_items"
      referencedColumns: ["venue_id","course_id","id"]
    },{
      foreignKeyName: "wedding_menu_items_venue_id_wedding_id_fkey"
      columns: ["venue_id","wedding_id"]
isOneToOne: false
      referencedRelation: "weddings"
      referencedColumns: ["venue_id","id"]
    }
                  ]
                },"wedding_payments": {
                  Row: {
                    "amount_cents": number,"cancel_reason": string | null,"cancelled_at": string | null,"cancelled_by": string | null,"cost_id": string,"created_at": string,"id": string,"method": string,"paid_on": string,"recorded_by": string | null,"reference": string,"venue_id": string,"wedding_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_cents": number,"cancel_reason"?: string | null,"cancelled_at"?: string | null,"cancelled_by"?: string | null,"cost_id": string,"created_at"?: string,"id": string,"method": string,"paid_on": string,"recorded_by"?: string | null,"reference"?: string,"venue_id": string,"wedding_id": string
                  }
                  Update: {
                    "amount_cents"?: number,"cancel_reason"?: string | null,"cancelled_at"?: string | null,"cancelled_by"?: string | null,"cost_id"?: string,"created_at"?: string,"id"?: string,"method"?: string,"paid_on"?: string,"recorded_by"?: string | null,"reference"?: string,"venue_id"?: string,"wedding_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "wedding_payments_venue_id_wedding_id_cost_id_fkey"
      columns: ["venue_id","wedding_id","cost_id"]
isOneToOne: false
      referencedRelation: "wedding_costs"
      referencedColumns: ["venue_id","wedding_id","id"]
    }
                  ]
                },"wedding_supplies": {
                  Row: {
                    "amount": number,"basis": string,"category": string,"id": string,"name": string,"order_days_before": number,"ordered_quantity": number | null,"per": number,"spare_percent": number,"status": string,"supplier": string,"supply_item_id": string | null,"venue_id": string,"version": number,"wedding_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"basis": string,"category": string,"id"?: string,"name": string,"order_days_before": number,"ordered_quantity"?: number | null,"per"?: number,"spare_percent"?: number,"status"?: string,"supplier"?: string,"supply_item_id"?: string | null,"venue_id": string,"version"?: number,"wedding_id": string
                  }
                  Update: {
                    "amount"?: number,"basis"?: string,"category"?: string,"id"?: string,"name"?: string,"order_days_before"?: number,"ordered_quantity"?: number | null,"per"?: number,"spare_percent"?: number,"status"?: string,"supplier"?: string,"supply_item_id"?: string | null,"venue_id"?: string,"version"?: number,"wedding_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "wedding_supplies_venue_id_supply_item_id_fkey"
      columns: ["venue_id","supply_item_id"]
isOneToOne: false
      referencedRelation: "supply_items"
      referencedColumns: ["venue_id","id"]
    },{
      foreignKeyName: "wedding_supplies_venue_id_wedding_id_fkey"
      columns: ["venue_id","wedding_id"]
isOneToOne: false
      referencedRelation: "weddings"
      referencedColumns: ["venue_id","id"]
    }
                  ]
                },"weddings": {
                  Row: {
                    "couple_names": string,"created_at": string,"id": string,"layout_version": number,"menu_id": string | null,"room_id": string | null,"rsvp_deadline": string | null,"status": string,"venue_id": string,"wedding_date": string
                  }
                  ComputedFields: never
                  Insert: {
                    "couple_names": string,"created_at"?: string,"id"?: string,"layout_version"?: number,"menu_id"?: string | null,"room_id"?: string | null,"rsvp_deadline"?: string | null,"status"?: string,"venue_id": string,"wedding_date": string
                  }
                  Update: {
                    "couple_names"?: string,"created_at"?: string,"id"?: string,"layout_version"?: number,"menu_id"?: string | null,"room_id"?: string | null,"rsvp_deadline"?: string | null,"status"?: string,"venue_id"?: string,"wedding_date"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "weddings_venue_id_fkey"
      columns: ["venue_id"]
isOneToOne: false
      referencedRelation: "venues"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "weddings_venue_id_menu_id_fkey"
      columns: ["venue_id","menu_id"]
isOneToOne: false
      referencedRelation: "menus"
      referencedColumns: ["venue_id","id"]
    },{
      foreignKeyName: "weddings_venue_id_room_id_fkey"
      columns: ["venue_id","room_id"]
isOneToOne: false
      referencedRelation: "rooms"
      referencedColumns: ["venue_id","id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "accept_invitation":
{ Args: { "p_token_hash": string,"p_user_id": string }; Returns: boolean
                           },
"add_usual_supplies":
{ Args: { "p_actor_id": string,"p_venue_id": string,"p_wedding_id": string }; Returns: number
                           },
"allow_request":
{ Args: { "p_key": string,"p_limit": number,"p_seconds": number }; Returns: boolean
                           },
"assign_seat":
{ Args: { "p_actor_id": string,"p_from_seat": number,"p_from_table": string,"p_guest_id": string,"p_to_seat": number,"p_to_table": string,"p_wedding_id": string }; Returns: undefined
                           },
"cancel_guest_link":
{ Args: { "p_actor_id": string,"p_id": string,"p_wedding_id": string }; Returns: undefined
                           },
"cancel_payment":
{ Args: { "p_actor_id": string,"p_id": string,"p_reason": string,"p_venue_id": string,"p_wedding_id": string }; Returns: undefined
                           },
"create_invitation":
{ Args: { "p_actor_id": string,"p_email": string,"p_expires_at": string,"p_role": string,"p_token_hash": string,"p_venue_id": string,"p_wedding_id": string }; Returns: string
                           },
"create_venue":
{ Args: { "p_name": string,"p_slug": string,"p_time_zone": string }; Returns: string
                           },
"delete_cost":
{ Args: { "p_actor_id": string,"p_id": string,"p_venue_id": string,"p_wedding_id": string }; Returns: undefined
                           },
"delete_household":
{ Args: { "p_actor_id": string,"p_id": string,"p_wedding_id": string }; Returns: undefined
                           },
"delete_setup":
{ Args: { "p_actor_id": string,"p_id": string,"p_kind": string,"p_venue_id": string }; Returns: undefined
                           },
"delete_wedding":
{ Args: { "p_actor_id": string,"p_couple_names": string,"p_venue_id": string,"p_wedding_id": string }; Returns: undefined
                           },
"delete_wedding_supply":
{ Args: { "p_actor_id": string,"p_id": string,"p_venue_id": string,"p_wedding_id": string }; Returns: undefined
                           },
"export_wedding":
{ Args: { "p_actor_id": string,"p_venue_id": string,"p_wedding_id": string }; Returns: Json
                           },
"import_households":
{ Args: { "p_actor_id": string,"p_data": Json,"p_wedding_id": string }; Returns: number
                           },
"layout_rules":
{ Args: { "p_wedding_id": string }; Returns: Json
                           },
"publish_venue_details":
{ Args: { "p_actor_id": string,"p_venue_id": string,"p_version": number }; Returns: undefined
                           },
"record_payment":
{ Args: { "p_actor_id": string,"p_cost_id": string,"p_data": Json,"p_venue_id": string,"p_wedding_id": string }; Returns: undefined
                           },
"remove_venue_member":
{ Args: { "p_actor_id": string,"p_user_id": string,"p_venue_id": string }; Returns: undefined
                           },
"reopen_wedding":
{ Args: { "p_actor_id": string,"p_venue_id": string,"p_wedding_id": string }; Returns: undefined
                           },
"revoke_invitation":
{ Args: { "p_actor_id": string,"p_id": string,"p_venue_id": string }; Returns: undefined
                           },
"save_branding":
{ Args: { "p_actor_id": string,"p_data": Json,"p_venue_id": string }; Returns: undefined
                           },
"save_cost":
{ Args: { "p_actor_id": string,"p_data": Json,"p_id": string,"p_venue_id": string,"p_version": number,"p_wedding_id": string }; Returns: string
                           },
"save_household":
{ Args: { "p_actor_id": string,"p_data": Json,"p_id": string,"p_version": number,"p_wedding_id": string }; Returns: string
                           },
"save_invitation_card":
{ Args: { "p_actor_id": string,"p_data": Json,"p_version": number,"p_wedding_id": string }; Returns: number
                           },
"save_layout":
{ Args: { "p_actor_id": string,"p_confirmed_guests": number,"p_rules": Json,"p_tables": Json,"p_version": number,"p_wedding_id": string }; Returns: Json
                           },
"save_menu":
{ Args: { "p_actor_id": string,"p_confirmed_guests": number,"p_data": Json,"p_id": string,"p_venue_id": string,"p_version": number }; Returns: Json
                           },
"save_reply":
{ Args: { "p_guests": Json,"p_household_id": string,"p_link_version": number,"p_version": number }; Returns: number
                           },
"save_room":
{ Args: { "p_actor_id": string,"p_data": Json,"p_id": string,"p_venue_id": string,"p_version": number }; Returns: string
                           },
"save_supply_item":
{ Args: { "p_actor_id": string,"p_data": Json,"p_id": string,"p_venue_id": string,"p_version": number }; Returns: string
                           },
"save_table_type":
{ Args: { "p_actor_id": string,"p_data": Json,"p_id": string,"p_venue_id": string }; Returns: string
                           },
"save_venue_draft":
{ Args: { "p_actor_id": string,"p_data": Json,"p_venue_id": string,"p_version": number }; Returns: number
                           },
"save_wedding":
{ Args: { "p_actor_id": string,"p_confirmed_guests": number,"p_data": Json,"p_id": string,"p_venue_id": string }; Returns: Json
                           },
"save_wedding_supply":
{ Args: { "p_actor_id": string,"p_data": Json,"p_id": string,"p_venue_id": string,"p_version": number,"p_wedding_id": string }; Returns: string
                           },
"set_branding_image":
{ Args: { "p_actor_id": string,"p_kind": string,"p_path": string,"p_venue_id": string }; Returns: string
                           },
"set_dish_offered":
{ Args: { "p_actor_id": string,"p_confirmed_guests": number,"p_item_id": string,"p_offered": boolean,"p_wedding_id": string }; Returns: Json
                           },
"set_supply_order":
{ Args: { "p_actor_id": string,"p_id": string,"p_ordered_quantity": number,"p_status": string,"p_venue_id": string,"p_version": number,"p_wedding_id": string }; Returns: undefined
                           },
"submit_final":
{ Args: { "p_actor_id": string,"p_snapshot": Json,"p_wedding_id": string }; Returns: number
                           },
"wedding_snapshot":
{ Args: { "p_wedding_id": string }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            
          }
        }
} as const
