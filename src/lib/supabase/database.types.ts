/**
 * Types générés manuellement — alignés sur supabase/migrations/001_initial_schema.sql
 * Après connexion : npx supabase gen types typescript --project-id XXX > src/lib/supabase/database.types.ts
 */

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type UserRole = 'owner' | 'petsitter' | 'admin' | 'foster_family' | 'volunteer' | 'pro_rescue' | 'partner'
export type DocumentCategory = 'carnet_sante' | 'ordonnance' | 'facture' | 'assurance' | 'directives_anticipees' | 'divers'
export type SubscriptionPlan = 'monthly' | 'yearly' | 'petsitter_vip'
export type SubscriptionStatus = 'active' | 'cancelled' | 'past_due' | 'trialing'
export type MissionStatus = 'pending' | 'accepted' | 'declined' | 'completed' | 'cancelled'
export type MissionType = 'urgence' | 'garde'
export type InvoiceStatus = 'paid' | 'pending' | 'failed'

type TableDef<Row, Insert, Update = Partial<Insert>> = {
  Row: Row
  Insert: Insert
  Update: Update
  Relationships: []
}

export type Database = {
  public: {
    Tables: {
      profiles: TableDef<
        {
          id: string
          email: string
          first_name: string
          last_name: string
          phone: string
          address: string
          birth_date: string | null
          role: UserRole
          avatar_url: string | null
          two_factor_enabled: boolean
          consent_accepted_at: string | null
          consent_version: string | null
          marketing_opt_in: boolean | null
          qr_token: string | null
          must_change_password: boolean
          id_document_path: string | null
          proof_of_address_path: string | null
          identity_verified: boolean
          identity_verified_at: string | null
          last_availability_reminder_at: string | null
          communication_channels: string[]
          communication_notes: string
          last_sign_in_at: string | null
          home_access_notes: string
          access_petsitter: boolean
          access_partner: boolean
          created_at: string
        },
        {
          id: string
          email: string
          first_name: string
          last_name: string
          phone?: string
          address?: string
          birth_date?: string | null
          role?: UserRole
          avatar_url?: string | null
          two_factor_enabled?: boolean
          consent_accepted_at?: string | null
          consent_version?: string | null
          marketing_opt_in?: boolean | null
          qr_token?: string | null
          must_change_password?: boolean
          id_document_path?: string | null
          proof_of_address_path?: string | null
          identity_verified?: boolean
          identity_verified_at?: string | null
          last_availability_reminder_at?: string | null
          communication_channels?: string[]
          communication_notes?: string
          last_sign_in_at?: string | null
          home_access_notes?: string
          access_petsitter?: boolean
          access_partner?: boolean
          created_at?: string
        }
      >
      pets: TableDef<
        {
          id: string
          owner_id: string
          photo: string | null
          photo_profile: string | null
          name: string
          species: string
          breed: string
          sex: string
          birth_date: string
          weight: number
          color: string
          identification_number: string
          distinctive_marks: string | null
          sp_code: string | null
          treatments: string
          allergies: string
          diet: string
          special_instructions: string
          vet_name: string
          vet_phone: string
          vet_address: string
          qr_token: string
          created_at: string
        },
        {
          id?: string
          owner_id: string
          photo?: string | null
          photo_profile?: string | null
          name: string
          species: string
          breed: string
          sex: string
          birth_date: string
          weight: number
          color: string
          identification_number: string
          distinctive_marks?: string | null
          sp_code?: string | null
          treatments: string
          allergies: string
          diet: string
          special_instructions: string
          vet_name: string
          vet_phone: string
          vet_address: string
          qr_token?: string
          created_at?: string
        }
      >
      referents: TableDef<
        {
          id: string
          owner_id: string
          first_name: string
          last_name: string
          phone: string
          email: string
          address: string
          priority: number
          pet_ids: string[]
        },
        {
          id?: string
          owner_id: string
          first_name: string
          last_name: string
          phone: string
          email: string
          address: string
          priority: number
          pet_ids?: string[]
        }
      >
      documents: TableDef<
        {
          id: string
          owner_id: string
          pet_id: string | null
          name: string
          category: DocumentCategory
          file_name: string
          file_size: number
          storage_path: string | null
          uploaded_at: string
        },
        {
          id?: string
          owner_id: string
          pet_id?: string | null
          name: string
          category: DocumentCategory
          file_name: string
          file_size: number
          storage_path?: string | null
          uploaded_at?: string
        }
      >
      subscriptions: TableDef<
        {
          id: string
          owner_id: string
          plan: SubscriptionPlan
          status: SubscriptionStatus
          price: number
          start_date: string
          renewal_date: string
          auto_renew: boolean
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          early_activation_requested: boolean
          early_activation_at: string | null
          cgv_version_accepted: string | null
          activation_scheduled_at: string | null
          service_activated_at: string | null
          retractation_deadline: string | null
          retractation_consent_ip: string | null
          retractation_consent_ua: string | null
        },
        {
          id?: string
          owner_id: string
          plan: SubscriptionPlan
          status: SubscriptionStatus
          price: number
          start_date: string
          renewal_date: string
          auto_renew: boolean
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          early_activation_requested?: boolean
          early_activation_at?: string | null
          cgv_version_accepted?: string | null
          activation_scheduled_at?: string | null
          service_activated_at?: string | null
          retractation_deadline?: string | null
          retractation_consent_ip?: string | null
          retractation_consent_ua?: string | null
        }
      >
      invoices: TableDef<
        {
          id: string
          owner_id: string
          amount: number
          date: string
          status: InvoiceStatus
          plan: SubscriptionPlan
          stripe_invoice_id: string | null
        },
        {
          id?: string
          owner_id: string
          amount: number
          date: string
          status: InvoiceStatus
          plan: SubscriptionPlan
          stripe_invoice_id?: string | null
        }
      >
      missions: TableDef<
        {
          id: string
          pet_id: string
          pet_name: string
          owner_id: string
          owner_name: string
          petsitter_id: string | null
          type: MissionType
          status: MissionStatus
          description: string
          address: string
          created_at: string
        },
        {
          id?: string
          pet_id: string
          pet_name: string
          owner_id: string
          owner_name: string
          petsitter_id?: string | null
          type: MissionType
          status: MissionStatus
          description: string
          address: string
          created_at?: string
        }
      >
      petsitter_profiles: TableDef<
        {
          id: string
          user_id: string
          photo: string | null
          bio: string
          phone: string
          email: string
          address: string
          id_document_path: string | null
          proof_of_address_path: string | null
          criminal_record_path: string | null
          has_acaced: boolean | null
          available_days: string[]
          available_hours: string
          availability_calendar: Json
          service_area: string
          department_code: string | null
          verified: boolean
          verification_status: string
          refusal_reason: string
          refused_at: string | null
          transport_questionnaire: Json
          id_consent_at: string | null
          id_consent_version: string | null
        },
        {
          id?: string
          user_id: string
          photo?: string | null
          bio?: string
          phone?: string
          email?: string
          address?: string
          id_document_path?: string | null
          proof_of_address_path?: string | null
          criminal_record_path?: string | null
          has_acaced?: boolean | null
          available_days?: string[]
          available_hours?: string
          availability_calendar?: Json
          service_area?: string
          department_code?: string | null
          verified?: boolean
          verification_status?: string
          refusal_reason?: string
          refused_at?: string | null
          transport_questionnaire?: Json
          id_consent_at?: string | null
          id_consent_version?: string | null
        }
      >
      caregiver_profiles: TableDef<
        {
          id: string
          user_id: string
          kind: 'foster_family' | 'volunteer' | 'both'
          photo: string | null
          bio: string
          phone: string
          email: string
          address: string
          department_code: string | null
          birth_date: string | null
          postal_code: string
          city: string
          engagement_types: string[]
          intervention_radius_km: number | null
          can_travel: boolean | null
          has_vehicle: boolean | null
          questionnaire: Json
          id_document_path: string | null
          proof_of_address_path: string | null
          criminal_record_path: string | null
          insurance_path: string | null
          housing_photo_paths: string[]
          outdoor_photo_paths: string[]
          own_animals_photo_paths: string[]
          about_me: string
          motivation: string
          important_notes: string
          info_accuracy_at: string | null
          charter_accepted_at: string | null
          contact_authorized_at: string | null
          confidentiality_accepted_at: string | null
          available_days: string[]
          available_hours: string
          service_area: string
          verified: boolean
          verified_at: string | null
          verification_notes: string
          created_at: string
          updated_at: string
        },
        {
          id?: string
          user_id: string
          kind: 'foster_family' | 'volunteer' | 'both'
          photo?: string | null
          bio?: string
          phone?: string
          email?: string
          address?: string
          department_code?: string | null
          birth_date?: string | null
          postal_code?: string
          city?: string
          engagement_types?: string[]
          intervention_radius_km?: number | null
          can_travel?: boolean | null
          has_vehicle?: boolean | null
          questionnaire?: Json
          id_document_path?: string | null
          proof_of_address_path?: string | null
          criminal_record_path?: string | null
          insurance_path?: string | null
          housing_photo_paths?: string[]
          outdoor_photo_paths?: string[]
          own_animals_photo_paths?: string[]
          about_me?: string
          motivation?: string
          important_notes?: string
          info_accuracy_at?: string | null
          charter_accepted_at?: string | null
          contact_authorized_at?: string | null
          confidentiality_accepted_at?: string | null
          available_days?: string[]
          available_hours?: string
          service_area?: string
          verified?: boolean
          verified_at?: string | null
          verification_notes?: string
          created_at?: string
          updated_at?: string
        }
      >
      activities: TableDef<
        {
          id: string
          owner_id: string
          type: string
          message: string
          created_at: string
        },
        {
          id?: string
          owner_id: string
          type: string
          message: string
          created_at?: string
        }
      >
      site_settings: TableDef<
        {
          id: string
          settings: Json
          updated_at: string
        },
        {
          id?: string
          settings: Json
          updated_at?: string
        }
      >
      shop_products: TableDef<
        {
          id: string
          slug: string
          name: string
          short_description: string
          description: string
          price_cents: number
          category: string
          animal_target: string
          image_url: string
          image_alt: string
          highlights: string[]
          sizes_enabled: boolean
          sizes: string[]
          parcel_size: string
          stock_qty: number
          digital_file_path: string
          active: boolean
          sort_order: number
          retractation_excluded: boolean
          product_kind: string
          created_at: string
          updated_at: string
        },
        {
          id: string
          slug: string
          name: string
          short_description?: string
          description?: string
          price_cents: number
          category?: string
          animal_target?: string
          image_url?: string
          image_alt?: string
          highlights?: string[]
          sizes_enabled?: boolean
          sizes?: string[]
          parcel_size?: string
          stock_qty?: number
          digital_file_path?: string
          active?: boolean
          sort_order?: number
          retractation_excluded?: boolean
          product_kind?: string
          created_at?: string
          updated_at?: string
        }
      >
      withdrawal_requests: TableDef<
        {
          id: string
          reference: string
          user_id: string | null
          consumer_email: string
          consumer_name: string | null
          consumer_address: string | null
          contract_type: string
          contract_label: string
          order_number: string | null
          subscription_id: string | null
          stripe_session_id: string | null
          stripe_payment_intent_id: string | null
          stripe_subscription_id: string | null
          stripe_charge_id: string | null
          stripe_refund_id: string | null
          contracted_at: string | null
          received_at: string | null
          deadline_at: string
          requested_at: string
          confirmation_email: string
          request_body: string
          early_activation_consent: boolean
          amount_paid_cents: number
          amount_refund_cents: number | null
          status: string
          refunded_at: string | null
          cgv_version: string | null
          source: string
          admin_notes: string | null
          created_at: string
          updated_at: string
        },
        {
          id?: string
          reference: string
          user_id?: string | null
          consumer_email: string
          consumer_name?: string | null
          consumer_address?: string | null
          contract_type: string
          contract_label: string
          order_number?: string | null
          subscription_id?: string | null
          stripe_session_id?: string | null
          stripe_payment_intent_id?: string | null
          stripe_subscription_id?: string | null
          stripe_charge_id?: string | null
          stripe_refund_id?: string | null
          contracted_at?: string | null
          received_at?: string | null
          deadline_at: string
          requested_at?: string
          confirmation_email: string
          request_body: string
          early_activation_consent?: boolean
          amount_paid_cents?: number
          amount_refund_cents?: number | null
          status?: string
          refunded_at?: string | null
          cgv_version?: string | null
          source?: string
          admin_notes?: string | null
          created_at?: string
          updated_at?: string
        }
      >
      withdrawal_events: TableDef<
        {
          id: string
          withdrawal_id: string
          event_type: string
          message: string
          meta: Record<string, unknown>
          actor_id: string | null
          created_at: string
        },
        {
          id?: string
          withdrawal_id: string
          event_type: string
          message: string
          meta?: Record<string, unknown>
          actor_id?: string | null
          created_at?: string
        }
      >
      early_performance_consents: TableDef<
        {
          id: string
          user_id: string | null
          contract_type: string
          contract_ref: string | null
          request_early: boolean
          acknowledge_full_loss: boolean
          cgv_version: string | null
          accepted_at: string
          ip: string | null
          user_agent: string | null
          meta: Record<string, unknown>
        },
        {
          id?: string
          user_id?: string | null
          contract_type: string
          contract_ref?: string | null
          request_early?: boolean
          acknowledge_full_loss?: boolean
          cgv_version?: string | null
          accepted_at?: string
          ip?: string | null
          user_agent?: string | null
          meta?: Record<string, unknown>
        }
      >
      actu_posts: TableDef<
        {
          id: string
          slug: string
          title: string
          excerpt: string
          body: string
          cover_image_url: string
          cover_image_alt: string
          seo_title: string
          seo_description: string
          keywords: string[]
          author_name: string
          published: boolean
          published_at: string | null
          created_at: string
          updated_at: string
        },
        {
          id: string
          slug: string
          title: string
          excerpt?: string
          body?: string
          cover_image_url?: string
          cover_image_alt?: string
          seo_title?: string
          seo_description?: string
          keywords?: string[]
          author_name?: string
          published?: boolean
          published_at?: string | null
          created_at?: string
          updated_at?: string
        }
      >
      advance_directives: TableDef<
        {
          id: string
          owner_id: string
          pet_ids: string[]
          scope_key: string
          priority_name: string
          priority_phone: string
          priority_relation: string
          backup_name: string
          backup_phone: string
          backup_relation: string
          tertiary_name: string
          tertiary_phone: string
          tertiary_relation: string
          allow_partner_shelter: boolean
          allow_foster_family: boolean
          people_to_notify: string
          special_instructions: string
          medication: string
          feeding_habits: string
          daily_habits: string
          veterinarian_info: string
          situations: string[]
          no_referent: boolean
          is_draft: boolean
          document_version: number
          document_number: string
          content_hash: string
          signed_full_name: string
          signature_data: string
          consent_accepted: boolean
          consent_version: string
          signed_at: string | null
          created_at: string
          updated_at: string
        },
        {
          id?: string
          owner_id: string
          pet_ids?: string[]
          scope_key?: string
          priority_name?: string
          priority_phone?: string
          priority_relation?: string
          backup_name?: string
          backup_phone?: string
          backup_relation?: string
          tertiary_name?: string
          tertiary_phone?: string
          tertiary_relation?: string
          allow_partner_shelter?: boolean
          allow_foster_family?: boolean
          people_to_notify?: string
          special_instructions?: string
          medication?: string
          feeding_habits?: string
          daily_habits?: string
          veterinarian_info?: string
          situations?: string[]
          no_referent?: boolean
          is_draft?: boolean
          document_version?: number
          document_number?: string
          content_hash?: string
          signed_full_name?: string
          signature_data?: string
          consent_accepted?: boolean
          consent_version?: string
          signed_at?: string | null
          created_at?: string
          updated_at?: string
        }
      >
      partner_care_authorizations: TableDef<
        {
          id: string
          owner_id: string
          pet_id: string | null
          allow_partner: boolean
          spending_cap_euros: number | null
          custom_cap_euros: number | null
          payer_name: string
          payer_phone: string
          payer_email: string
          payer_relation: string
          tariff_version: string
          tariff_accepted_at: string | null
          revoked_at: string | null
          notes: string
          created_at: string
          updated_at: string
        },
        {
          id?: string
          owner_id: string
          pet_id?: string | null
          allow_partner?: boolean
          spending_cap_euros?: number | null
          custom_cap_euros?: number | null
          payer_name?: string
          payer_phone?: string
          payer_email?: string
          payer_relation?: string
          tariff_version?: string
          tariff_accepted_at?: string | null
          revoked_at?: string | null
          notes?: string
          created_at?: string
          updated_at?: string
        }
      >
      partner_tariff_schedules: TableDef<
        {
          id: string
          version: string
          title: string
          body_md: string
          items: Json
          active: boolean
          published_at: string | null
          created_at: string
        },
        {
          id?: string
          version: string
          title: string
          body_md?: string
          items?: Json
          active?: boolean
          published_at?: string | null
          created_at?: string
        }
      >
      animal_partners: TableDef<
        {
          id: string
          user_id: string | null
          company_name: string
          siret: string | null
          contact_email: string | null
          contact_phone: string | null
          city: string | null
          radius_km: number | null
          home_commune: Record<string, unknown> | null
          intervention_communes: unknown
          availability_calendar: Record<string, unknown>
          immediate_mode: 'immediate' | 'appointment' | 'unavailable'
          immediate_expires_at: string | null
          accept_urgent: boolean
          accept_night: boolean
          max_animals: number | null
          acaced_doc_path: string | null
          service_rates: Record<string, unknown>
          species_handled: string[]
          services: string[]
          insurance_doc_path: string | null
          qualifications: string
          availability_status: 'available' | 'unavailable' | 'full'
          validated_at: string | null
          suspended_at: string | null
          pilot_partner: boolean
          notes: string
          docs_verified_at: string | null
          transport_questionnaire: Json
          created_at: string
          updated_at: string
        },
        {
          id?: string
          user_id?: string | null
          company_name: string
          siret?: string | null
          contact_email?: string | null
          contact_phone?: string | null
          city?: string | null
          radius_km?: number | null
          home_commune?: Record<string, unknown> | null
          intervention_communes?: unknown
          availability_calendar?: Record<string, unknown>
          immediate_mode?: 'immediate' | 'appointment' | 'unavailable'
          immediate_expires_at?: string | null
          accept_urgent?: boolean
          accept_night?: boolean
          max_animals?: number | null
          acaced_doc_path?: string | null
          service_rates?: Record<string, unknown>
          species_handled?: string[]
          services?: string[]
          insurance_doc_path?: string | null
          qualifications?: string
          availability_status?: 'available' | 'unavailable' | 'full'
          validated_at?: string | null
          suspended_at?: string | null
          pilot_partner?: boolean
          notes?: string
          docs_verified_at?: string | null
          transport_questionnaire?: Json
          created_at?: string
          updated_at?: string
        }
      >
      animal_partner_missions: TableDef<
        {
          id: string
          partner_id: string | null
          owner_id: string | null
          pet_id: string | null
          authorization_id: string | null
          status: 'pending' | 'proposed' | 'accepted' | 'refused' | 'in_progress' | 'animal_secured' | 'completed' | 'cancelled'
          estimated_cost_euros: number | null
          spending_cap_euros: number | null
          location_text: string | null
          motif: string
          urgency: string
          professional_type: string
          scheduled_at: string | null
          duration_label: string
          extra_notes: string
          owner_label: string
          animals_label: string
          pet_ids: string[]
          triggered_by: string | null
          triggered_by_label: string
          triggered_by_role: string
          status_log: Json
          meta: Json
          claimed_by: string | null
          created_at: string
          updated_at: string
        },
        {
          id?: string
          partner_id?: string | null
          owner_id?: string | null
          pet_id?: string | null
          authorization_id?: string | null
          status?: 'pending' | 'proposed' | 'accepted' | 'refused' | 'in_progress' | 'animal_secured' | 'completed' | 'cancelled'
          estimated_cost_euros?: number | null
          spending_cap_euros?: number | null
          location_text?: string | null
          motif?: string
          urgency?: string
          professional_type?: string
          scheduled_at?: string | null
          duration_label?: string
          extra_notes?: string
          owner_label?: string
          animals_label?: string
          pet_ids?: string[]
          triggered_by?: string | null
          triggered_by_label?: string
          triggered_by_role?: string
          status_log?: Json
          meta?: Json
          claimed_by?: string | null
          created_at?: string
          updated_at?: string
        }
      >
      support_conversations: TableDef<
        {
          id: string
          client_id: string
          client_role: string
          client_name: string
          client_email: string
          subject: string
          last_message_at: string
          last_message_preview: string
          client_unread: number
          admin_unread: number
          created_at: string
        },
        {
          id?: string
          client_id: string
          client_role: string
          client_name?: string
          client_email?: string
          subject?: string
          last_message_at?: string
          last_message_preview?: string
          client_unread?: number
          admin_unread?: number
          created_at?: string
        }
      >
      support_messages: TableDef<
        {
          id: string
          conversation_id: string
          sender_id: string
          body: string
          created_at: string
        },
        {
          id?: string
          conversation_id: string
          sender_id: string
          body: string
          created_at?: string
        }
      >
      contact_messages: TableDef<
        {
          id: string
          name: string
          email: string
          subject: string
          message: string
          consent_given: boolean
          consent_at: string | null
          created_at: string
        },
        {
          id?: string
          name: string
          email: string
          subject: string
          message: string
          consent_given?: boolean
          consent_at?: string | null
          created_at?: string
        }
      >
      push_devices: TableDef<
        {
          id: string
          user_id: string
          token: string
          platform: string
          created_at: string
          updated_at: string
        },
        {
          id?: string
          user_id: string
          token: string
          platform?: string
          created_at?: string
          updated_at?: string
        }
      >
      pro_organizations: TableDef<
        {
          id: string
          name: string
          kind: string
          city: string | null
          contact_email: string | null
          notes: string | null
          validated_at: string | null
          created_at: string
          updated_at: string
          logo_url: string | null
          logo_mark: string | null
          brand_primary: string | null
          brand_secondary: string | null
          logo_authorized: boolean
          logo_authorization_ref: string | null
          logo_authorized_at: string | null
          legal_display_name: string | null
        },
        {
          id?: string
          name: string
          kind?: string
          city?: string | null
          contact_email?: string | null
          notes?: string | null
          validated_at?: string | null
          created_at?: string
          updated_at?: string
          logo_url?: string | null
          logo_mark?: string | null
          brand_primary?: string | null
          brand_secondary?: string | null
          logo_authorized?: boolean
          logo_authorization_ref?: string | null
          logo_authorized_at?: string | null
          legal_display_name?: string | null
        }
      >
      pro_profiles: TableDef<
        {
          user_id: string
          org_id: string | null
          job_title: string | null
          permission_level: string
          validated_at: string | null
          validated_by: string | null
          mfa_required: boolean
          created_at: string
          updated_at: string
        },
        {
          user_id: string
          org_id?: string | null
          job_title?: string | null
          permission_level?: string
          validated_at?: string | null
          validated_by?: string | null
          mfa_required?: boolean
          created_at?: string
          updated_at?: string
        }
      >
      pro_access_logs: TableDef<
        {
          id: string
          user_id: string
          action: string
          token_type: string | null
          qr_token: string | null
          pet_id: string | null
          owner_id: string | null
          meta: Json
          created_at: string
        },
        {
          id?: string
          user_id: string
          action: string
          token_type?: string | null
          qr_token?: string | null
          pet_id?: string | null
          owner_id?: string | null
          meta?: Json
          created_at?: string
        }
      >
      admin_audit_logs: TableDef<
        {
          id: string
          admin_id: string | null
          action: string
          target_type: string
          target_id: string | null
          meta: Json
          created_at: string
        },
        {
          id?: string
          admin_id?: string | null
          action: string
          target_type?: string
          target_id?: string | null
          meta?: Json
          created_at?: string
        }
      >
      owner_protection_plans: TableDef<
        {
          id: string
          owner_id: string
          status: string
          situations: string[]
          temporary_solutions: string
          definitive_solutions: string
          securpats_recommendations: string
          oriented_organizations: string
          owner_notes: string
          last_reviewed_at: string | null
          created_at: string
          updated_at: string
        },
        {
          id?: string
          owner_id: string
          status?: string
          situations?: string[]
          temporary_solutions?: string
          definitive_solutions?: string
          securpats_recommendations?: string
          oriented_organizations?: string
          owner_notes?: string
          last_reviewed_at?: string | null
          created_at?: string
          updated_at?: string
        }
      >
      pet_death_dispositions: TableDef<
        {
          id: string
          owner_id: string
          pet_id: string
          solutions: string[]
          chosen_name: string
          chosen_contact: string
          care_agreement: string
          has_testamentary_provisions: boolean
          notary_contact: string
          extra_info: string
          confirmation_doc_path: string | null
          wants_securpats_support: boolean
          created_at: string
          updated_at: string
        },
        {
          id?: string
          owner_id: string
          pet_id: string
          solutions?: string[]
          chosen_name?: string
          chosen_contact?: string
          care_agreement?: string
          has_testamentary_provisions?: boolean
          notary_contact?: string
          extra_info?: string
          confirmation_doc_path?: string | null
          wants_securpats_support?: boolean
          created_at?: string
          updated_at?: string
        }
      >
      owner_support_requests: TableDef<
        {
          id: string
          owner_id: string
          plan_id: string | null
          situations: string[]
          message: string
          status: string
          urgent: boolean
          created_at: string
          updated_at: string
        },
        {
          id?: string
          owner_id: string
          plan_id?: string | null
          situations?: string[]
          message?: string
          status?: string
          urgent?: boolean
          created_at?: string
          updated_at?: string
        }
      >
      orientation_directory: TableDef<
        {
          id: string
          name: string
          structure_type: string
          contact_email: string
          contact_phone: string
          website: string
          address: string
          geo_zone: string
          species_accepted: string[]
          care_conditions: string
          financial_conditions: string
          situations_handled: string[]
          extra_info: string
          verified_at: string | null
          status: string
          active: boolean
          created_at: string
          updated_at: string
        },
        {
          id?: string
          name: string
          structure_type?: string
          contact_email?: string
          contact_phone?: string
          website?: string
          address?: string
          geo_zone?: string
          species_accepted?: string[]
          care_conditions?: string
          financial_conditions?: string
          situations_handled?: string[]
          extra_info?: string
          verified_at?: string | null
          status?: string
          active?: boolean
          created_at?: string
          updated_at?: string
        }
      >
      owner_orientations: TableDef<
        {
          id: string
          owner_id: string
          request_id: string | null
          directory_id: string | null
          org_name: string
          solution_summary: string
          contact_info: string
          known_conditions: string
          steps_to_take: string
          admin_comment: string
          status: string
          created_by: string | null
          created_at: string
          updated_at: string
        },
        {
          id?: string
          owner_id: string
          request_id?: string | null
          directory_id?: string | null
          org_name?: string
          solution_summary?: string
          contact_info?: string
          known_conditions?: string
          steps_to_take?: string
          admin_comment?: string
          status?: string
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
      >
      admin_case_notes: TableDef<
        {
          id: string
          owner_id: string
          related_type: string
          related_id: string | null
          note: string
          created_by: string | null
          created_at: string
        },
        {
          id?: string
          owner_id: string
          related_type?: string
          related_id?: string | null
          note: string
          created_by?: string | null
          created_at?: string
        }
      >
      public_signalements: TableDef<
        {
          id: string
          created_at: string
          updated_at: string
          token_type: string
          qr_token: string
          motif: string
          details: string
          reporter_phone_e164: string
          status: string
          ip_hash: string | null
          device_hash: string | null
          owner_id: string | null
          pet_id: string | null
          sms_verified_at: string | null
        },
        {
          id?: string
          created_at?: string
          updated_at?: string
          token_type: string
          qr_token: string
          motif: string
          details?: string
          reporter_phone_e164: string
          status?: string
          ip_hash?: string | null
          device_hash?: string | null
          owner_id?: string | null
          pet_id?: string | null
          sms_verified_at?: string | null
        }
      >
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      get_pet_by_qr_token: {
        Args: { token: string }
        Returns: Database['public']['Tables']['pets']['Row'][]
      }
      get_referents_by_qr_token: {
        Args: { token: string }
        Returns: Database['public']['Tables']['referents']['Row'][]
      }
      get_owner_rescue_bundle: {
        Args: { token: string }
        Returns: Json
      }
      get_public_pet_qr_summary: {
        Args: { token: string }
        Returns: { recognized: boolean; kind: string; display_name: string }[]
      }
      get_public_owner_qr_summary: {
        Args: { token: string }
        Returns: { recognized: boolean; kind: string; pets_count: number; pets: Json }[]
      }
      get_pro_pet_rescue: {
        Args: { token: string }
        Returns: Json
      }
      get_assigned_mission_dossier: {
        Args: { p_kind: string; p_mission_id: string }
        Returns: Json
      }
      get_pro_owner_rescue: {
        Args: { token: string }
        Returns: Json
      }
      is_pro_rescue: {
        Args: Record<string, never>
        Returns: boolean
      }
      is_admin: {
        Args: Record<string, never>
        Returns: boolean
      }
      claim_care_mission: {
        Args: { p_mission_id: string }
        Returns: Database['public']['Tables']['animal_partner_missions']['Row']
      }
      update_care_mission_as_assignee: {
        Args: { p_mission_id: string; p_status: string }
        Returns: Database['public']['Tables']['animal_partner_missions']['Row']
      }
      search_owners_for_care_mission: {
        Args: { p_query: string }
        Returns: { id: string; label: string; email: string; phone: string; pets: Json }[]
      }
      accept_mission: {
        Args: { p_mission_id: string }
        Returns: Database['public']['Tables']['missions']['Row']
      }
      get_or_create_support_conversation: {
        Args: Record<string, never>
        Returns: Database['public']['Tables']['support_conversations']['Row']
      }
      admin_open_support_conversation: {
        Args: { p_client_id: string }
        Returns: Database['public']['Tables']['support_conversations']['Row']
      }
      send_support_message: {
        Args: { p_conversation_id: string; p_body: string }
        Returns: Database['public']['Tables']['support_messages']['Row']
      }
      mark_support_conversation_read: {
        Args: { p_conversation_id: string }
        Returns: undefined
      }
      list_verified_petsitters: {
        Args: { p_department_code?: string | null }
        Returns: {
          user_id: string
          first_name: string
          last_name: string
          photo: string | null
          bio: string
          phone: string
          email: string
          address: string
          available_days: string[]
          available_hours: string
          service_area: string
          department_code: string | null
        }[]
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

export type Tables<T extends keyof Database['public']['Tables']> = Database['public']['Tables'][T]['Row']
export type TablesInsert<T extends keyof Database['public']['Tables']> = Database['public']['Tables'][T]['Insert']
export type TablesUpdate<T extends keyof Database['public']['Tables']> = Database['public']['Tables'][T]['Update']
