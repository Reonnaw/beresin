// Mirrors the output of `pnpm db:types`; regenerate instead of editing once the schema is live.

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          full_name: string | null;
          phone: string | null;
          role: Database["public"]["Enums"]["user_role"];
          created_at: string;
        };
        Insert: {
          id: string;
          full_name?: string | null;
          phone?: string | null;
          role?: Database["public"]["Enums"]["user_role"];
          created_at?: string;
        };
        Update: {
          id?: string;
          full_name?: string | null;
          phone?: string | null;
          role?: Database["public"]["Enums"]["user_role"];
          created_at?: string;
        };
        Relationships: [];
      };
      laptop_models: {
        Row: {
          id: string;
          slug: string;
          name: string;
          brand: string;
          release_year: number | null;
          model_url: string | null;
          thumbnail_url: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          slug: string;
          name: string;
          brand: string;
          release_year?: number | null;
          model_url?: string | null;
          thumbnail_url?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          slug?: string;
          name?: string;
          brand?: string;
          release_year?: number | null;
          model_url?: string | null;
          thumbnail_url?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      laptop_components: {
        Row: {
          id: string;
          model_id: string;
          module_type: Database["public"]["Enums"]["module_type"];
          name: string;
          mesh_name: string;
          explode_direction: number[];
          description: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          model_id: string;
          module_type: Database["public"]["Enums"]["module_type"];
          name: string;
          mesh_name: string;
          explode_direction?: number[];
          description?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          model_id?: string;
          module_type?: Database["public"]["Enums"]["module_type"];
          name?: string;
          mesh_name?: string;
          explode_direction?: number[];
          description?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "laptop_components_model_id_fkey";
            columns: ["model_id"];
            isOneToOne: false;
            referencedRelation: "laptop_models";
            referencedColumns: ["id"];
          },
        ];
      };
      diagnostic_issues: {
        Row: {
          id: string;
          module_type: Database["public"]["Enums"]["module_type"];
          title: string;
          symptoms: string[];
          description: string | null;
          severity: Database["public"]["Enums"]["issue_severity"];
          estimated_cost_min: number;
          estimated_cost_max: number;
          estimated_duration_minutes: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          module_type: Database["public"]["Enums"]["module_type"];
          title: string;
          symptoms?: string[];
          description?: string | null;
          severity?: Database["public"]["Enums"]["issue_severity"];
          estimated_cost_min: number;
          estimated_cost_max: number;
          estimated_duration_minutes?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          module_type?: Database["public"]["Enums"]["module_type"];
          title?: string;
          symptoms?: string[];
          description?: string | null;
          severity?: Database["public"]["Enums"]["issue_severity"];
          estimated_cost_min?: number;
          estimated_cost_max?: number;
          estimated_duration_minutes?: number;
          created_at?: string;
        };
        Relationships: [];
      };
      spare_parts: {
        Row: {
          id: string;
          model_id: string | null;
          module_type: Database["public"]["Enums"]["module_type"];
          sku: string;
          name: string;
          description: string | null;
          price: number;
          stock: number;
          image_url: string | null;
          model_url: string | null;
          is_active: boolean;
          created_at: string;
          warranty_days: number;
        };
        Insert: {
          id?: string;
          model_id?: string | null;
          module_type: Database["public"]["Enums"]["module_type"];
          sku: string;
          name: string;
          description?: string | null;
          price: number;
          stock?: number;
          image_url?: string | null;
          model_url?: string | null;
          is_active?: boolean;
          created_at?: string;
          warranty_days?: number;
        };
        Update: {
          id?: string;
          model_id?: string | null;
          module_type?: Database["public"]["Enums"]["module_type"];
          sku?: string;
          name?: string;
          description?: string | null;
          price?: number;
          stock?: number;
          image_url?: string | null;
          model_url?: string | null;
          is_active?: boolean;
          created_at?: string;
          warranty_days?: number;
        };
        Relationships: [
          {
            foreignKeyName: "spare_parts_model_id_fkey";
            columns: ["model_id"];
            isOneToOne: false;
            referencedRelation: "laptop_models";
            referencedColumns: ["id"];
          },
        ];
      };
      service_bookings: {
        Row: {
          id: string;
          user_id: string;
          model_id: string | null;
          technician_id: string | null;
          status: Database["public"]["Enums"]["booking_status"];
          service_type: Database["public"]["Enums"]["service_type"];
          scheduled_at: string;
          address: string | null;
          notes: string | null;
          diagnosis: Json;
          estimated_cost: number | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          model_id?: string | null;
          technician_id?: string | null;
          status?: Database["public"]["Enums"]["booking_status"];
          service_type: Database["public"]["Enums"]["service_type"];
          scheduled_at: string;
          address?: string | null;
          notes?: string | null;
          diagnosis?: Json;
          estimated_cost?: number | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          model_id?: string | null;
          technician_id?: string | null;
          status?: Database["public"]["Enums"]["booking_status"];
          service_type?: Database["public"]["Enums"]["service_type"];
          scheduled_at?: string;
          address?: string | null;
          notes?: string | null;
          diagnosis?: Json;
          estimated_cost?: number | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "service_bookings_model_id_fkey";
            columns: ["model_id"];
            isOneToOne: false;
            referencedRelation: "laptop_models";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "service_bookings_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "service_bookings_technician_id_fkey";
            columns: ["technician_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      orders: {
        Row: {
          id: string;
          user_id: string;
          status: Database["public"]["Enums"]["order_status"];
          total_amount: number;
          shipping_address: string;
          paid_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          status?: Database["public"]["Enums"]["order_status"];
          total_amount: number;
          shipping_address: string;
          paid_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          status?: Database["public"]["Enums"]["order_status"];
          total_amount?: number;
          shipping_address?: string;
          paid_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "orders_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      knowledge_chunks: {
        Row: {
          id: string;
          source_id: string;
          title: string;
          source_type: "general_hardware" | "beresin_docs";
          category: string;
          language: "id" | "en";
          chunk_index: number;
          content: string;
          content_hash: string;
          /** pgvector column; PostgREST reads and writes it as a "[0.1,0.2,...]" string. */
          embedding: string;
          embedding_model: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          source_id: string;
          title: string;
          source_type: "general_hardware" | "beresin_docs";
          category: string;
          language?: "id" | "en";
          chunk_index: number;
          content: string;
          content_hash: string;
          embedding: string;
          embedding_model: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          source_id?: string;
          title?: string;
          source_type?: "general_hardware" | "beresin_docs";
          category?: string;
          language?: "id" | "en";
          chunk_index?: number;
          content?: string;
          content_hash?: string;
          embedding?: string;
          embedding_model?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      order_items: {
        Row: {
          id: string;
          order_id: string;
          spare_part_id: string;
          quantity: number;
          unit_price: number;
        };
        Insert: {
          id?: string;
          order_id: string;
          spare_part_id: string;
          quantity: number;
          unit_price: number;
        };
        Update: {
          id?: string;
          order_id?: string;
          spare_part_id?: string;
          quantity?: number;
          unit_price?: number;
        };
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "order_items_spare_part_id_fkey";
            columns: ["spare_part_id"];
            isOneToOne: false;
            referencedRelation: "spare_parts";
            referencedColumns: ["id"];
          },
        ];
      };
      part_reviews: {
        Row: {
          id: string;
          spare_part_id: string;
          user_id: string;
          author_name: string;
          rating: number;
          comment: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          spare_part_id: string;
          user_id: string;
          author_name?: string;
          rating: number;
          comment?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          spare_part_id?: string;
          user_id?: string;
          author_name?: string;
          rating?: number;
          comment?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "part_reviews_spare_part_id_fkey";
            columns: ["spare_part_id"];
            isOneToOne: false;
            referencedRelation: "spare_parts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "part_reviews_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      site_reviews: {
        Row: {
          id: string;
          user_id: string;
          author_name: string;
          rating: number;
          comment: string;
          is_hidden: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          author_name?: string;
          rating: number;
          comment: string;
          is_hidden?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          author_name?: string;
          rating?: number;
          comment?: string;
          is_hidden?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "site_reviews_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      payment_transactions: {
        Row: {
          id: string;
          order_id: string | null;
          booking_id: string | null;
          user_id: string;
          technician_id: string | null;
          midtrans_order_id: string;
          midtrans_transaction_id: string | null;
          snap_token: string | null;
          snap_redirect_url: string | null;
          payment_type: string | null;
          transaction_status: string;
          fraud_status: string | null;
          gross_amount: number;
          raw_webhook_payload: Json | null;
          expires_at: string | null;
          paid_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          order_id?: string | null;
          booking_id?: string | null;
          user_id: string;
          technician_id?: string | null;
          midtrans_order_id: string;
          midtrans_transaction_id?: string | null;
          snap_token?: string | null;
          snap_redirect_url?: string | null;
          payment_type?: string | null;
          transaction_status?: string;
          fraud_status?: string | null;
          gross_amount: number;
          raw_webhook_payload?: Json | null;
          expires_at?: string | null;
          paid_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          order_id?: string | null;
          booking_id?: string | null;
          user_id?: string;
          technician_id?: string | null;
          midtrans_order_id?: string;
          midtrans_transaction_id?: string | null;
          snap_token?: string | null;
          snap_redirect_url?: string | null;
          payment_type?: string | null;
          transaction_status?: string;
          fraud_status?: string | null;
          gross_amount?: number;
          raw_webhook_payload?: Json | null;
          expires_at?: string | null;
          paid_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "payment_transactions_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "payment_transactions_booking_id_fkey";
            columns: ["booking_id"];
            isOneToOne: false;
            referencedRelation: "service_bookings";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "payment_transactions_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "payment_transactions_technician_id_fkey";
            columns: ["technician_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      work_proofs: {
        Row: {
          id: string;
          booking_id: string | null;
          order_id: string | null;
          technician_id: string | null;
          submitted_by: string;
          media_urls: string[];
          action_notes: string;
          submitted_at: string;
          customer_confirmed_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          booking_id?: string | null;
          order_id?: string | null;
          technician_id?: string | null;
          submitted_by: string;
          media_urls: string[];
          action_notes: string;
          submitted_at?: string;
          customer_confirmed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          booking_id?: string | null;
          order_id?: string | null;
          technician_id?: string | null;
          submitted_by?: string;
          media_urls?: string[];
          action_notes?: string;
          submitted_at?: string;
          customer_confirmed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "work_proofs_booking_id_fkey";
            columns: ["booking_id"];
            isOneToOne: false;
            referencedRelation: "service_bookings";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "work_proofs_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "work_proofs_technician_id_fkey";
            columns: ["technician_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "work_proofs_submitted_by_fkey";
            columns: ["submitted_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      warranty_claims: {
        Row: {
          id: string;
          warranty_id: string;
          claimant_id: string;
          complaint_description: string;
          evidence_urls: string[];
          status: Database["public"]["Enums"]["warranty_claim_status"];
          rework_booking_id: string | null;
          technician_notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          warranty_id: string;
          claimant_id: string;
          complaint_description: string;
          evidence_urls?: string[];
          status?: Database["public"]["Enums"]["warranty_claim_status"];
          rework_booking_id?: string | null;
          technician_notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          warranty_id?: string;
          claimant_id?: string;
          complaint_description?: string;
          evidence_urls?: string[];
          status?: Database["public"]["Enums"]["warranty_claim_status"];
          rework_booking_id?: string | null;
          technician_notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "warranty_claims_warranty_id_fkey";
            columns: ["warranty_id"];
            isOneToOne: false;
            referencedRelation: "warranties";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "warranty_claims_rework_booking_id_fkey";
            columns: ["rework_booking_id"];
            isOneToOne: false;
            referencedRelation: "service_bookings";
            referencedColumns: ["id"];
          },
        ];
      };
      notifications: {
        Row: {
          id: string;
          user_id: string;
          kind: string;
          title: string;
          body: string | null;
          link: string | null;
          read_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          kind: string;
          title: string;
          body?: string | null;
          link?: string | null;
          read_at?: string | null;
          created_at?: string;
        };
        Update: {
          read_at?: string | null;
        };
        Relationships: [];
      };
      warranties: {
        Row: {
          id: string;
          warranty_code: string;
          work_proof_id: string;
          booking_id: string | null;
          order_id: string | null;
          customer_id: string;
          technician_id: string | null;
          device_info: Json;
          issued_at: string;
          service_warranty_expires_at: string | null;
          part_warranty_expires_at: string;
          status: Database["public"]["Enums"]["warranty_status"];
          proof_hash: string;
          blockchain_status: Database["public"]["Enums"]["blockchain_status"];
          tx_hash: string | null;
          block_number: number | null;
          block_timestamp: string | null;
          blockchain_network: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          warranty_code: string;
          work_proof_id: string;
          booking_id?: string | null;
          order_id?: string | null;
          customer_id: string;
          technician_id?: string | null;
          device_info: Json;
          issued_at: string;
          service_warranty_expires_at?: string | null;
          part_warranty_expires_at: string;
          status?: Database["public"]["Enums"]["warranty_status"];
          proof_hash: string;
          blockchain_status?: Database["public"]["Enums"]["blockchain_status"];
          tx_hash?: string | null;
          block_number?: number | null;
          block_timestamp?: string | null;
          blockchain_network?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          warranty_code?: string;
          work_proof_id?: string;
          booking_id?: string | null;
          order_id?: string | null;
          customer_id?: string;
          technician_id?: string | null;
          device_info?: Json;
          issued_at?: string;
          service_warranty_expires_at?: string | null;
          part_warranty_expires_at?: string;
          status?: Database["public"]["Enums"]["warranty_status"];
          proof_hash?: string;
          blockchain_status?: Database["public"]["Enums"]["blockchain_status"];
          tx_hash?: string | null;
          block_number?: number | null;
          block_timestamp?: string | null;
          blockchain_network?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "warranties_work_proof_id_fkey";
            columns: ["work_proof_id"];
            isOneToOne: true;
            referencedRelation: "work_proofs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "warranties_booking_id_fkey";
            columns: ["booking_id"];
            isOneToOne: false;
            referencedRelation: "service_bookings";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "warranties_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "warranties_customer_id_fkey";
            columns: ["customer_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "warranties_technician_id_fkey";
            columns: ["technician_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      escrow_ledger: {
        Row: {
          id: string;
          payment_transaction_id: string;
          order_id: string | null;
          booking_id: string | null;
          technician_id: string | null;
          status: Database["public"]["Enums"]["escrow_status"];
          total_amount: number;
          platform_fee: number;
          technician_amount: number;
          part_amount: number;
          technician_released: number;
          refunded_amount: number | null;
          needs_refund: boolean;
          note: string | null;
          held_at: string;
          released_at: string | null;
          refunded_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          payment_transaction_id: string;
          order_id?: string | null;
          booking_id?: string | null;
          technician_id?: string | null;
          status?: Database["public"]["Enums"]["escrow_status"];
          total_amount: number;
          platform_fee: number;
          technician_amount: number;
          part_amount: number;
          technician_released?: number;
          refunded_amount?: number | null;
          needs_refund?: boolean;
          note?: string | null;
          held_at?: string;
          released_at?: string | null;
          refunded_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          payment_transaction_id?: string;
          order_id?: string | null;
          booking_id?: string | null;
          technician_id?: string | null;
          status?: Database["public"]["Enums"]["escrow_status"];
          total_amount?: number;
          platform_fee?: number;
          technician_amount?: number;
          part_amount?: number;
          technician_released?: number;
          refunded_amount?: number | null;
          needs_refund?: boolean;
          note?: string | null;
          held_at?: string;
          released_at?: string | null;
          refunded_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "escrow_ledger_payment_transaction_id_fkey";
            columns: ["payment_transaction_id"];
            isOneToOne: true;
            referencedRelation: "payment_transactions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "escrow_ledger_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "escrow_ledger_booking_id_fkey";
            columns: ["booking_id"];
            isOneToOne: false;
            referencedRelation: "service_bookings";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "escrow_ledger_technician_id_fkey";
            columns: ["technician_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      escrow_movements: {
        Row: {
          id: string;
          ledger_id: string;
          technician_id: string | null;
          kind: "held" | "release_partial" | "release_full" | "refund";
          amount: number;
          technician_amount: number;
          actor_id: string | null;
          note: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          ledger_id: string;
          technician_id?: string | null;
          kind: "held" | "release_partial" | "release_full" | "refund";
          amount: number;
          technician_amount?: number;
          actor_id?: string | null;
          note?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          ledger_id?: string;
          technician_id?: string | null;
          kind?: "held" | "release_partial" | "release_full" | "refund";
          amount?: number;
          technician_amount?: number;
          actor_id?: string | null;
          note?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "escrow_movements_ledger_id_fkey";
            columns: ["ledger_id"];
            isOneToOne: false;
            referencedRelation: "escrow_ledger";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "escrow_movements_technician_id_fkey";
            columns: ["technician_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "escrow_movements_actor_id_fkey";
            columns: ["actor_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      technician_payouts: {
        Row: {
          id: string;
          technician_id: string;
          amount: number;
          status: "pending" | "paid" | "cancelled";
          proof_url: string | null;
          note: string | null;
          processed_by: string | null;
          processed_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          technician_id: string;
          amount: number;
          status?: "pending" | "paid" | "cancelled";
          proof_url?: string | null;
          note?: string | null;
          processed_by?: string | null;
          processed_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          technician_id?: string;
          amount?: number;
          status?: "pending" | "paid" | "cancelled";
          proof_url?: string | null;
          note?: string | null;
          processed_by?: string | null;
          processed_at?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "technician_payouts_technician_id_fkey";
            columns: ["technician_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "technician_payouts_processed_by_fkey";
            columns: ["processed_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      is_technician: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      create_payment_transaction: {
        Args: { p_kind: string; p_target: string };
        Returns: Json;
      };
      attach_snap_token: {
        Args: { p_payment: string; p_token: string; p_redirect_url: string; p_expires_at: string };
        Returns: undefined;
      };
      fail_payment_attempt: {
        Args: { p_payment: string };
        Returns: undefined;
      };
      apply_midtrans_notification: {
        Args: {
          p_midtrans_order_id: string;
          p_outcome: string;
          p_transaction_status: string;
          p_fraud_status?: string;
          p_payment_type?: string;
          p_midtrans_transaction_id?: string;
          p_gross_amount: number;
          p_payload: Json;
          p_platform_fee: number;
          p_technician_amount: number;
          p_part_amount: number;
        };
        Returns: string;
      };
      release_escrow: {
        Args: { p_ledger: string; p_mode: string; p_amount?: number; p_note?: string };
        Returns: undefined;
      };
      refund_escrow: {
        Args: { p_ledger: string; p_note?: string };
        Returns: undefined;
      };
      technician_balance: {
        Args: { p_technician: string };
        Returns: Json;
      };
      record_technician_payout: {
        Args: { p_technician: string; p_amount: number; p_proof_url: string; p_note?: string };
        Returns: string;
      };
      has_purchased: {
        Args: { part: string };
        Returns: boolean;
      };
      part_sales: {
        Args: Record<PropertyKey, never>;
        Returns: { spare_part_id: string; sold: number }[];
      };
      place_order: {
        Args: { items: Json; shipping_address: string };
        Returns: string;
      };
      match_knowledge_chunks: {
        Args: {
          query_embedding: string;
          match_count?: number;
          min_similarity?: number;
          filter_source_types?: string[] | null;
        };
        Returns: {
          id: string;
          source_id: string;
          title: string;
          source_type: string;
          category: string;
          language: string;
          chunk_index: number;
          content: string;
          similarity: number;
        }[];
      };
      submit_work_proof: {
        Args: { p_kind: string; p_target: string; p_media: string[]; p_notes: string };
        Returns: string;
      };
      confirm_work_proof: {
        Args: { p_kind: string; p_target: string };
        Returns: string;
      };
      mark_warranty_anchored: {
        Args: { p_warranty: string; p_tx_hash: string; p_block_number: number; p_block_timestamp: string; p_network: string };
        Returns: undefined;
      };
      mark_warranty_anchor_failed: {
        Args: { p_warranty: string };
        Returns: undefined;
      };
      get_public_warranty: {
        Args: { p_warranty_id: string };
        Returns: Json;
      };
      get_public_warranty_media: {
        Args: { p_warranty_id: string };
        Returns: string[] | null;
      };
      submit_warranty_claim: {
        Args: { p_warranty: string; p_description: string; p_evidence?: string[] };
        Returns: string;
      };
      review_warranty_claim: {
        Args: { p_claim: string; p_action: string; p_notes?: string | null; p_scheduled_at?: string | null };
        Returns: string;
      };
      warranty_proof_hash: {
        Args: {
          p_kind: string; p_target: string; p_customer: string; p_technician: string | null;
          p_device: string; p_notes: string; p_media: string[]; p_confirmed_at: string;
        };
        Returns: string;
      };
      set_site_review_hidden: {
        Args: { review: string; hidden: boolean };
        Returns: undefined;
      };
    };
    Enums: {
      user_role: "customer" | "technician" | "admin";
      module_type:
        | "battery"
        | "fan"
        | "ram"
        | "ssd"
        | "keyboard"
        | "screen"
        | "motherboard"
        | "expansion_card";
      issue_severity: "low" | "medium" | "high" | "critical";
      service_type: "drop_off" | "home_service";
      booking_status:
        | "pending"
        | "confirmed"
        | "dibayar_escrow"
        | "in_progress"
        | "menunggu_konfirmasi"
        | "completed"
        | "cancelled";
      order_status:
        | "pending"
        | "dibayar_escrow"
        | "paid"
        | "shipped"
        | "menunggu_konfirmasi"
        | "delivered"
        | "cancelled";
      escrow_status: "held" | "released_partial" | "released_full" | "refunded";
      warranty_status: "active" | "expired" | "claimed" | "void";
      blockchain_status: "pending" | "queued" | "confirmed" | "failed";
      warranty_claim_status: "submitted" | "reviewing" | "approved_rework" | "rejected" | "resolved";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type PublicSchema = Database["public"];

export type Tables<T extends keyof PublicSchema["Tables"]> =
  PublicSchema["Tables"][T]["Row"];

export type TablesInsert<T extends keyof PublicSchema["Tables"]> =
  PublicSchema["Tables"][T]["Insert"];

export type TablesUpdate<T extends keyof PublicSchema["Tables"]> =
  PublicSchema["Tables"][T]["Update"];

export type Enums<T extends keyof PublicSchema["Enums"]> =
  PublicSchema["Enums"][T];
