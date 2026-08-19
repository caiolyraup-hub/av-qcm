export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.15";
  };
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: {
          extensions?: Json;
          operationName?: string;
          query?: string;
          variables?: Json;
        };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      app_users: {
        Row: {
          assistant_name: string | null;
          auth_user_id: string | null;
          created_at: string;
          email: string;
          full_name: string;
          id: string;
          is_active: boolean;
          organization_id: string;
          updated_at: string;
        };
        Insert: {
          assistant_name?: string | null;
          auth_user_id?: string | null;
          created_at?: string;
          email: string;
          full_name: string;
          id?: string;
          is_active?: boolean;
          organization_id: string;
          updated_at?: string;
        };
        Update: {
          assistant_name?: string | null;
          auth_user_id?: string | null;
          created_at?: string;
          email?: string;
          full_name?: string;
          id?: string;
          is_active?: boolean;
          organization_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "app_users_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      audit_logs: {
        Row: {
          action_type: string;
          actor_assistant: string | null;
          actor_user_id: string | null;
          correlation_id: string;
          created_at: string;
          id: string;
          justification: string | null;
          new_value: Json | null;
          organization_id: string;
          previous_value: Json | null;
          related_project_id: string | null;
          related_user_id: string | null;
          result: string;
          target_id: string | null;
          target_table: string | null;
        };
        Insert: {
          action_type: string;
          actor_assistant?: string | null;
          actor_user_id?: string | null;
          correlation_id?: string;
          created_at?: string;
          id?: string;
          justification?: string | null;
          new_value?: Json | null;
          organization_id: string;
          previous_value?: Json | null;
          related_project_id?: string | null;
          related_user_id?: string | null;
          result?: string;
          target_id?: string | null;
          target_table?: string | null;
        };
        Update: {
          action_type?: string;
          actor_assistant?: string | null;
          actor_user_id?: string | null;
          correlation_id?: string;
          created_at?: string;
          id?: string;
          justification?: string | null;
          new_value?: Json | null;
          organization_id?: string;
          previous_value?: Json | null;
          related_project_id?: string | null;
          related_user_id?: string | null;
          result?: string;
          target_id?: string | null;
          target_table?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "audit_logs_actor_user_id_fkey";
            columns: ["actor_user_id"];
            isOneToOne: false;
            referencedRelation: "app_users";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "audit_logs_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "audit_logs_related_project_id_fkey";
            columns: ["related_project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "audit_logs_related_user_id_fkey";
            columns: ["related_user_id"];
            isOneToOne: false;
            referencedRelation: "app_users";
            referencedColumns: ["id"];
          },
        ];
      };
      companies: {
        Row: {
          created_at: string;
          id: string;
          name: string;
          organization_id: string;
          segment: string | null;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          name: string;
          organization_id: string;
          segment?: string | null;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          name?: string;
          organization_id?: string;
          segment?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "companies_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      decision_makers: {
        Row: {
          company_id: string;
          contact_info: string | null;
          created_at: string;
          full_name: string;
          id: string;
          is_primary: boolean;
          updated_at: string;
        };
        Insert: {
          company_id: string;
          contact_info?: string | null;
          created_at?: string;
          full_name: string;
          id?: string;
          is_primary?: boolean;
          updated_at?: string;
        };
        Update: {
          company_id?: string;
          contact_info?: string | null;
          created_at?: string;
          full_name?: string;
          id?: string;
          is_primary?: boolean;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "decision_makers_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
        ];
      };
      design_brief_versions: {
        Row: {
          completed_at: string | null;
          created_at: string;
          data: Json;
          id: string;
          project_id: string;
          status: string;
          updated_at: string;
          version: number;
        };
        Insert: {
          completed_at?: string | null;
          created_at?: string;
          data?: Json;
          id?: string;
          project_id: string;
          status?: string;
          updated_at?: string;
          version?: number;
        };
        Update: {
          completed_at?: string | null;
          created_at?: string;
          data?: Json;
          id?: string;
          project_id?: string;
          status?: string;
          updated_at?: string;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: "design_brief_versions_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      google_connections: {
        Row: {
          connected_at: string;
          connected_by: string;
          created_at: string;
          disconnected_at: string | null;
          disconnected_by: string | null;
          google_account_email: string;
          google_account_id: string;
          granted_scopes: string[];
          id: string;
          last_error_category: string | null;
          last_verification_result: string | null;
          last_verified_at: string | null;
          organization_id: string;
          reauthorized_at: string | null;
          reauthorized_by: string | null;
          status: string;
          updated_at: string;
        };
        Insert: {
          connected_at?: string;
          connected_by: string;
          created_at?: string;
          disconnected_at?: string | null;
          disconnected_by?: string | null;
          google_account_email: string;
          google_account_id: string;
          granted_scopes: string[];
          id?: string;
          last_error_category?: string | null;
          last_verification_result?: string | null;
          last_verified_at?: string | null;
          organization_id: string;
          reauthorized_at?: string | null;
          reauthorized_by?: string | null;
          status: string;
          updated_at?: string;
        };
        Update: {
          connected_at?: string;
          connected_by?: string;
          created_at?: string;
          disconnected_at?: string | null;
          disconnected_by?: string | null;
          google_account_email?: string;
          google_account_id?: string;
          granted_scopes?: string[];
          id?: string;
          last_error_category?: string | null;
          last_verification_result?: string | null;
          last_verified_at?: string | null;
          organization_id?: string;
          reauthorized_at?: string | null;
          reauthorized_by?: string | null;
          status?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "google_connections_connected_by_fkey";
            columns: ["connected_by"];
            isOneToOne: false;
            referencedRelation: "app_users";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "google_connections_disconnected_by_fkey";
            columns: ["disconnected_by"];
            isOneToOne: false;
            referencedRelation: "app_users";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "google_connections_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "google_connections_reauthorized_by_fkey";
            columns: ["reauthorized_by"];
            isOneToOne: false;
            referencedRelation: "app_users";
            referencedColumns: ["id"];
          },
        ];
      };
      google_drive_folders: {
        Row: {
          actual_last_known_name: string | null;
          application_marker: string;
          archived_at: string | null;
          created_at: string;
          created_by: string;
          expected_name: string;
          external_created_at: string | null;
          external_folder_id: string | null;
          external_modified_at: string | null;
          folder_kind: string;
          google_connection_id: string;
          id: string;
          last_error_category: string | null;
          last_verification_status: string | null;
          last_verified_at: string | null;
          operation_id: string | null;
          organization_id: string;
          parent_mapping_id: string | null;
          project_id: string | null;
          provisioning_state: string;
          reservation_expires_at: string | null;
          updated_at: string;
        };
        Insert: {
          actual_last_known_name?: string | null;
          application_marker: string;
          archived_at?: string | null;
          created_at?: string;
          created_by: string;
          expected_name: string;
          external_created_at?: string | null;
          external_folder_id?: string | null;
          external_modified_at?: string | null;
          folder_kind: string;
          google_connection_id: string;
          id?: string;
          last_error_category?: string | null;
          last_verification_status?: string | null;
          last_verified_at?: string | null;
          operation_id?: string | null;
          organization_id: string;
          parent_mapping_id?: string | null;
          project_id?: string | null;
          provisioning_state?: string;
          reservation_expires_at?: string | null;
          updated_at?: string;
        };
        Update: {
          actual_last_known_name?: string | null;
          application_marker?: string;
          archived_at?: string | null;
          created_at?: string;
          created_by?: string;
          expected_name?: string;
          external_created_at?: string | null;
          external_folder_id?: string | null;
          external_modified_at?: string | null;
          folder_kind?: string;
          google_connection_id?: string;
          id?: string;
          last_error_category?: string | null;
          last_verification_status?: string | null;
          last_verified_at?: string | null;
          operation_id?: string | null;
          organization_id?: string;
          parent_mapping_id?: string | null;
          project_id?: string | null;
          provisioning_state?: string;
          reservation_expires_at?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "google_drive_folders_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "app_users";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "google_drive_folders_google_connection_id_fkey";
            columns: ["google_connection_id"];
            isOneToOne: false;
            referencedRelation: "google_connections";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "google_drive_folders_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "google_drive_folders_parent_mapping_id_fkey";
            columns: ["parent_mapping_id"];
            isOneToOne: false;
            referencedRelation: "google_drive_folders";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "google_drive_folders_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      google_form_items: {
        Row: {
          archived_at: string | null;
          created_at: string;
          expected_index: number;
          external_item_id: string | null;
          external_question_id: string | null;
          google_form_mapping_id: string;
          id: string;
          item_key: string;
          item_type: string;
          organization_id: string;
          required: boolean;
          section_key: string;
          structural_digest: string;
          template_version: number;
          updated_at: string;
        };
        Insert: {
          archived_at?: string | null;
          created_at?: string;
          expected_index: number;
          external_item_id?: string | null;
          external_question_id?: string | null;
          google_form_mapping_id: string;
          id?: string;
          item_key: string;
          item_type: string;
          organization_id: string;
          required?: boolean;
          section_key: string;
          structural_digest: string;
          template_version: number;
          updated_at?: string;
        };
        Update: {
          archived_at?: string | null;
          created_at?: string;
          expected_index?: number;
          external_item_id?: string | null;
          external_question_id?: string | null;
          google_form_mapping_id?: string;
          id?: string;
          item_key?: string;
          item_type?: string;
          organization_id?: string;
          required?: boolean;
          section_key?: string;
          structural_digest?: string;
          template_version?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "google_form_items_google_form_mapping_id_fkey";
            columns: ["google_form_mapping_id"];
            isOneToOne: false;
            referencedRelation: "google_forms";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "google_form_items_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      google_forms: {
        Row: {
          actual_last_known_drive_file_name: string | null;
          application_marker: string;
          approved_title: string;
          archived_at: string | null;
          created_at: string;
          created_by: string;
          destination_folder_mapping_id: string;
          expected_drive_file_name: string;
          external_created_at: string | null;
          external_drive_file_id: string | null;
          external_form_id: string | null;
          external_modified_at: string | null;
          form_kind: string;
          google_connection_id: string;
          id: string;
          last_error_category: string | null;
          last_known_revision_id: string | null;
          last_verification_status: string | null;
          last_verified_at: string | null;
          operation_id: string | null;
          organization_id: string;
          project_id: string;
          provisioning_state: string;
          publish_state: string;
          reservation_expires_at: string | null;
          template_digest: string;
          template_key: string;
          template_version: number;
          temporary_document_name: string;
          updated_at: string;
        };
        Insert: {
          actual_last_known_drive_file_name?: string | null;
          application_marker: string;
          approved_title: string;
          archived_at?: string | null;
          created_at?: string;
          created_by: string;
          destination_folder_mapping_id: string;
          expected_drive_file_name: string;
          external_created_at?: string | null;
          external_drive_file_id?: string | null;
          external_form_id?: string | null;
          external_modified_at?: string | null;
          form_kind: string;
          google_connection_id: string;
          id?: string;
          last_error_category?: string | null;
          last_known_revision_id?: string | null;
          last_verification_status?: string | null;
          last_verified_at?: string | null;
          operation_id?: string | null;
          organization_id: string;
          project_id: string;
          provisioning_state?: string;
          publish_state?: string;
          reservation_expires_at?: string | null;
          template_digest: string;
          template_key: string;
          template_version: number;
          temporary_document_name: string;
          updated_at?: string;
        };
        Update: {
          actual_last_known_drive_file_name?: string | null;
          application_marker?: string;
          approved_title?: string;
          archived_at?: string | null;
          created_at?: string;
          created_by?: string;
          destination_folder_mapping_id?: string;
          expected_drive_file_name?: string;
          external_created_at?: string | null;
          external_drive_file_id?: string | null;
          external_form_id?: string | null;
          external_modified_at?: string | null;
          form_kind?: string;
          google_connection_id?: string;
          id?: string;
          last_error_category?: string | null;
          last_known_revision_id?: string | null;
          last_verification_status?: string | null;
          last_verified_at?: string | null;
          operation_id?: string | null;
          organization_id?: string;
          project_id?: string;
          provisioning_state?: string;
          publish_state?: string;
          reservation_expires_at?: string | null;
          template_digest?: string;
          template_key?: string;
          template_version?: number;
          temporary_document_name?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "google_forms_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "app_users";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "google_forms_destination_folder_mapping_id_fkey";
            columns: ["destination_folder_mapping_id"];
            isOneToOne: false;
            referencedRelation: "google_drive_folders";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "google_forms_google_connection_id_fkey";
            columns: ["google_connection_id"];
            isOneToOne: false;
            referencedRelation: "google_connections";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "google_forms_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "google_forms_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      manager_profiles: {
        Row: {
          created_at: string;
          id: string;
          manager_code: string;
          organization_id: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          manager_code: string;
          organization_id: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          manager_code?: string;
          organization_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "manager_profiles_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "manager_profiles_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "app_users";
            referencedColumns: ["id"];
          },
        ];
      };
      onboarding_records: {
        Row: {
          completed_at: string | null;
          confirmed_by: string | null;
          created_at: string;
          data: Json;
          id: string;
          project_id: string;
          status: string;
          updated_at: string;
          version: number;
        };
        Insert: {
          completed_at?: string | null;
          confirmed_by?: string | null;
          created_at?: string;
          data?: Json;
          id?: string;
          project_id: string;
          status?: string;
          updated_at?: string;
          version?: number;
        };
        Update: {
          completed_at?: string | null;
          confirmed_by?: string | null;
          created_at?: string;
          data?: Json;
          id?: string;
          project_id?: string;
          status?: string;
          updated_at?: string;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: "onboarding_records_confirmed_by_fkey";
            columns: ["confirmed_by"];
            isOneToOne: false;
            referencedRelation: "app_users";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "onboarding_records_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      organizations: {
        Row: {
          created_at: string;
          id: string;
          name: string;
          slug: string;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          name: string;
          slug: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          name?: string;
          slug?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      project_assignments: {
        Row: {
          assigned_at: string;
          assigned_by: string | null;
          id: string;
          is_current: boolean;
          manager_id: string;
          project_id: string;
          reason: string | null;
          unassigned_at: string | null;
        };
        Insert: {
          assigned_at?: string;
          assigned_by?: string | null;
          id?: string;
          is_current?: boolean;
          manager_id: string;
          project_id: string;
          reason?: string | null;
          unassigned_at?: string | null;
        };
        Update: {
          assigned_at?: string;
          assigned_by?: string | null;
          id?: string;
          is_current?: boolean;
          manager_id?: string;
          project_id?: string;
          reason?: string | null;
          unassigned_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "project_assignments_assigned_by_fkey";
            columns: ["assigned_by"];
            isOneToOne: false;
            referencedRelation: "app_users";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_assignments_manager_id_fkey";
            columns: ["manager_id"];
            isOneToOne: false;
            referencedRelation: "manager_profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_assignments_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      projects: {
        Row: {
          archived_at: string | null;
          company_id: string;
          created_at: string;
          current_manager_id: string | null;
          decision_maker_id: string | null;
          health: string;
          id: string;
          organization_id: string;
          project_code: string;
          stage: string;
          updated_at: string;
        };
        Insert: {
          archived_at?: string | null;
          company_id: string;
          created_at?: string;
          current_manager_id?: string | null;
          decision_maker_id?: string | null;
          health?: string;
          id?: string;
          organization_id: string;
          project_code: string;
          stage?: string;
          updated_at?: string;
        };
        Update: {
          archived_at?: string | null;
          company_id?: string;
          created_at?: string;
          current_manager_id?: string | null;
          decision_maker_id?: string | null;
          health?: string;
          id?: string;
          organization_id?: string;
          project_code?: string;
          stage?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "projects_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "projects_current_manager_id_fkey";
            columns: ["current_manager_id"];
            isOneToOne: false;
            referencedRelation: "manager_profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "projects_decision_maker_company_fk";
            columns: ["decision_maker_id", "company_id"];
            isOneToOne: false;
            referencedRelation: "decision_makers";
            referencedColumns: ["id", "company_id"];
          },
          {
            foreignKeyName: "projects_decision_maker_id_fkey";
            columns: ["decision_maker_id"];
            isOneToOne: false;
            referencedRelation: "decision_makers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "projects_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      roles: {
        Row: {
          code: string;
          created_at: string;
          description: string | null;
          id: string;
          name: string;
        };
        Insert: {
          code: string;
          created_at?: string;
          description?: string | null;
          id?: string;
          name: string;
        };
        Update: {
          code?: string;
          created_at?: string;
          description?: string | null;
          id?: string;
          name?: string;
        };
        Relationships: [];
      };
      task_recurrence_occurrences: {
        Row: {
          created_at: string;
          id: string;
          occurrence_date: string;
          rule_id: string;
          task_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          occurrence_date: string;
          rule_id: string;
          task_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          occurrence_date?: string;
          rule_id?: string;
          task_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "task_recurrence_occurrences_rule_id_fkey";
            columns: ["rule_id"];
            isOneToOne: false;
            referencedRelation: "task_recurrence_rules";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "task_recurrence_occurrences_task_id_fkey";
            columns: ["task_id"];
            isOneToOne: false;
            referencedRelation: "tasks";
            referencedColumns: ["id"];
          },
        ];
      };
      task_recurrence_rules: {
        Row: {
          created_at: string;
          created_by: string;
          day_of_month: number | null;
          day_of_week: number | null;
          description_template: string | null;
          frequency: string;
          id: string;
          is_paused: boolean;
          organization_id: string;
          project_id: string | null;
          responsible_user_id: string | null;
          title_template: string;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          created_by: string;
          day_of_month?: number | null;
          day_of_week?: number | null;
          description_template?: string | null;
          frequency: string;
          id?: string;
          is_paused?: boolean;
          organization_id: string;
          project_id?: string | null;
          responsible_user_id?: string | null;
          title_template: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          created_by?: string;
          day_of_month?: number | null;
          day_of_week?: number | null;
          description_template?: string | null;
          frequency?: string;
          id?: string;
          is_paused?: boolean;
          organization_id?: string;
          project_id?: string | null;
          responsible_user_id?: string | null;
          title_template?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "task_recurrence_rules_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "app_users";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "task_recurrence_rules_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "task_recurrence_rules_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "task_recurrence_rules_responsible_user_id_fkey";
            columns: ["responsible_user_id"];
            isOneToOne: false;
            referencedRelation: "app_users";
            referencedColumns: ["id"];
          },
        ];
      };
      task_trello_links: {
        Row: {
          board_link_id: string;
          created_at: string;
          external_card_id: string | null;
          external_card_url: string | null;
          id: string;
          idempotency_key: string;
          last_error_category: string | null;
          last_reconciled_at: string | null;
          last_reconciliation_status: string | null;
          last_synced_at: string | null;
          last_verified_at: string | null;
          retry_count: number;
          sync_marker: string;
          sync_state: string;
          task_id: string;
          updated_at: string;
        };
        Insert: {
          board_link_id: string;
          created_at?: string;
          external_card_id?: string | null;
          external_card_url?: string | null;
          id?: string;
          idempotency_key?: string;
          last_error_category?: string | null;
          last_reconciled_at?: string | null;
          last_reconciliation_status?: string | null;
          last_synced_at?: string | null;
          last_verified_at?: string | null;
          retry_count?: number;
          sync_marker?: string;
          sync_state?: string;
          task_id: string;
          updated_at?: string;
        };
        Update: {
          board_link_id?: string;
          created_at?: string;
          external_card_id?: string | null;
          external_card_url?: string | null;
          id?: string;
          idempotency_key?: string;
          last_error_category?: string | null;
          last_reconciled_at?: string | null;
          last_reconciliation_status?: string | null;
          last_synced_at?: string | null;
          last_verified_at?: string | null;
          retry_count?: number;
          sync_marker?: string;
          sync_state?: string;
          task_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "task_trello_links_board_link_id_fkey";
            columns: ["board_link_id"];
            isOneToOne: false;
            referencedRelation: "trello_board_links";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "task_trello_links_task_id_fkey";
            columns: ["task_id"];
            isOneToOne: true;
            referencedRelation: "tasks";
            referencedColumns: ["id"];
          },
        ];
      };
      task_trello_outbox: {
        Row: {
          attempt_count: number;
          claim_expires_at: string | null;
          claimed_at: string | null;
          claimed_by: string | null;
          created_at: string;
          id: string;
          idempotency_key: string;
          last_attempted_at: string | null;
          last_error_category: string | null;
          next_eligible_retry_at: string | null;
          operation: string;
          status: string;
          task_id: string;
          updated_at: string;
        };
        Insert: {
          attempt_count?: number;
          claim_expires_at?: string | null;
          claimed_at?: string | null;
          claimed_by?: string | null;
          created_at?: string;
          id?: string;
          idempotency_key?: string;
          last_attempted_at?: string | null;
          last_error_category?: string | null;
          next_eligible_retry_at?: string | null;
          operation: string;
          status?: string;
          task_id: string;
          updated_at?: string;
        };
        Update: {
          attempt_count?: number;
          claim_expires_at?: string | null;
          claimed_at?: string | null;
          claimed_by?: string | null;
          created_at?: string;
          id?: string;
          idempotency_key?: string;
          last_attempted_at?: string | null;
          last_error_category?: string | null;
          next_eligible_retry_at?: string | null;
          operation?: string;
          status?: string;
          task_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "task_trello_outbox_claimed_by_fkey";
            columns: ["claimed_by"];
            isOneToOne: false;
            referencedRelation: "app_users";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "task_trello_outbox_task_id_fkey";
            columns: ["task_id"];
            isOneToOne: false;
            referencedRelation: "tasks";
            referencedColumns: ["id"];
          },
        ];
      };
      tasks: {
        Row: {
          archived_at: string | null;
          completed_at: string | null;
          completed_by: string | null;
          created_at: string;
          created_by: string;
          description: string | null;
          due_date: string | null;
          due_time: string | null;
          due_timezone: string;
          id: string;
          idempotency_key: string | null;
          organization_id: string;
          project_id: string | null;
          responsible_user_id: string | null;
          source: string;
          source_reference_id: string | null;
          status: string;
          title: string;
          updated_at: string;
        };
        Insert: {
          archived_at?: string | null;
          completed_at?: string | null;
          completed_by?: string | null;
          created_at?: string;
          created_by: string;
          description?: string | null;
          due_date?: string | null;
          due_time?: string | null;
          due_timezone?: string;
          id?: string;
          idempotency_key?: string | null;
          organization_id: string;
          project_id?: string | null;
          responsible_user_id?: string | null;
          source?: string;
          source_reference_id?: string | null;
          status?: string;
          title: string;
          updated_at?: string;
        };
        Update: {
          archived_at?: string | null;
          completed_at?: string | null;
          completed_by?: string | null;
          created_at?: string;
          created_by?: string;
          description?: string | null;
          due_date?: string | null;
          due_time?: string | null;
          due_timezone?: string;
          id?: string;
          idempotency_key?: string | null;
          organization_id?: string;
          project_id?: string | null;
          responsible_user_id?: string | null;
          source?: string;
          source_reference_id?: string | null;
          status?: string;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "tasks_completed_by_fkey";
            columns: ["completed_by"];
            isOneToOne: false;
            referencedRelation: "app_users";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tasks_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "app_users";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tasks_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tasks_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tasks_responsible_user_id_fkey";
            columns: ["responsible_user_id"];
            isOneToOne: false;
            referencedRelation: "app_users";
            referencedColumns: ["id"];
          },
        ];
      };
      trello_board_links: {
        Row: {
          created_at: string;
          created_by: string | null;
          external_board_id: string | null;
          external_board_url: string | null;
          external_workspace_id: string | null;
          id: string;
          last_error_category: string | null;
          last_synced_at: string | null;
          last_verified_at: string | null;
          organization_id: string;
          project_id: string | null;
          provisioning_completed_at: string | null;
          provisioning_marker: string;
          provisioning_started_at: string | null;
          status_list_map: Json;
          sync_state: string;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          created_by?: string | null;
          external_board_id?: string | null;
          external_board_url?: string | null;
          external_workspace_id?: string | null;
          id?: string;
          last_error_category?: string | null;
          last_synced_at?: string | null;
          last_verified_at?: string | null;
          organization_id: string;
          project_id?: string | null;
          provisioning_completed_at?: string | null;
          provisioning_marker?: string;
          provisioning_started_at?: string | null;
          status_list_map?: Json;
          sync_state?: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          external_board_id?: string | null;
          external_board_url?: string | null;
          external_workspace_id?: string | null;
          id?: string;
          last_error_category?: string | null;
          last_synced_at?: string | null;
          last_verified_at?: string | null;
          organization_id?: string;
          project_id?: string | null;
          provisioning_completed_at?: string | null;
          provisioning_marker?: string;
          provisioning_started_at?: string | null;
          status_list_map?: Json;
          sync_state?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "trello_board_links_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "app_users";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "trello_board_links_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "trello_board_links_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      user_roles: {
        Row: {
          assigned_at: string;
          id: string;
          role_id: string;
          user_id: string;
        };
        Insert: {
          assigned_at?: string;
          id?: string;
          role_id: string;
          user_id: string;
        };
        Update: {
          assigned_at?: string;
          id?: string;
          role_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "user_roles_role_id_fkey";
            columns: ["role_id"];
            isOneToOne: false;
            referencedRelation: "roles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "user_roles_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "app_users";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      archive_task: { Args: { p_task_id: string }; Returns: undefined };
      claim_trello_outbox_batch: {
        Args: { p_lease_seconds?: number; p_limit?: number };
        Returns: {
          attempt_count: number;
          claim_expires_at: string | null;
          claimed_at: string | null;
          claimed_by: string | null;
          created_at: string;
          id: string;
          idempotency_key: string;
          last_attempted_at: string | null;
          last_error_category: string | null;
          next_eligible_retry_at: string | null;
          operation: string;
          status: string;
          task_id: string;
          updated_at: string;
        }[];
        SetofOptions: {
          from: "*";
          to: "task_trello_outbox";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      create_client_project: {
        Args: {
          p_company_name: string;
          p_company_segment: string;
          p_decision_maker_contact: string;
          p_decision_maker_name: string;
        };
        Returns: string;
      };
      create_task: {
        Args: {
          p_description?: string;
          p_due_date?: string;
          p_due_time?: string;
          p_project_id?: string;
          p_responsible_user_id?: string;
          p_title: string;
        };
        Returns: string;
      };
      disconnect_google_connection: {
        Args: { p_connection_id: string };
        Returns: {
          connected_at: string;
          connected_by: string;
          created_at: string;
          disconnected_at: string | null;
          disconnected_by: string | null;
          google_account_email: string;
          google_account_id: string;
          granted_scopes: string[];
          id: string;
          last_error_category: string | null;
          last_verification_result: string | null;
          last_verified_at: string | null;
          organization_id: string;
          reauthorized_at: string | null;
          reauthorized_by: string | null;
          status: string;
          updated_at: string;
        };
        SetofOptions: {
          from: "*";
          to: "google_connections";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      finalize_google_drive_folder_attempt: {
        Args: {
          p_actual_name?: string;
          p_error_category?: string;
          p_external_created_at?: string;
          p_external_modified_at?: string;
          p_id: string;
          p_operation_id: string;
          p_result: string;
        };
        Returns: {
          actual_last_known_name: string | null;
          application_marker: string;
          archived_at: string | null;
          created_at: string;
          created_by: string;
          expected_name: string;
          external_created_at: string | null;
          external_folder_id: string | null;
          external_modified_at: string | null;
          folder_kind: string;
          google_connection_id: string;
          id: string;
          last_error_category: string | null;
          last_verification_status: string | null;
          last_verified_at: string | null;
          operation_id: string | null;
          organization_id: string;
          parent_mapping_id: string | null;
          project_id: string | null;
          provisioning_state: string;
          reservation_expires_at: string | null;
          updated_at: string;
        };
        SetofOptions: {
          from: "*";
          to: "google_drive_folders";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      finalize_task_trello_link: {
        Args: {
          p_external_card_id: string;
          p_external_card_url: string;
          p_task_link_id: string;
        };
        Returns: undefined;
      };
      finalize_trello_board_link: {
        Args: {
          p_board_link_id: string;
          p_external_board_id: string;
          p_external_board_url: string;
          p_status_list_map: Json;
        };
        Returns: undefined;
      };
      finalize_trello_outbox_item:
        | {
            Args: {
              p_error_category?: string;
              p_outbox_id: string;
              p_result: string;
            };
            Returns: undefined;
          }
        | {
            Args: {
              p_error_category?: string;
              p_next_eligible_retry_at?: string;
              p_outbox_id: string;
              p_result: string;
            };
            Returns: undefined;
          };
      force_claim_trello_outbox_item: {
        Args: { p_lease_seconds?: number; p_outbox_id: string };
        Returns: {
          attempt_count: number;
          claim_expires_at: string | null;
          claimed_at: string | null;
          claimed_by: string | null;
          created_at: string;
          id: string;
          idempotency_key: string;
          last_attempted_at: string | null;
          last_error_category: string | null;
          next_eligible_retry_at: string | null;
          operation: string;
          status: string;
          task_id: string;
          updated_at: string;
        }[];
        SetofOptions: {
          from: "*";
          to: "task_trello_outbox";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      generate_task_occurrence: {
        Args: { p_occurrence_date: string; p_rule_id: string };
        Returns: string;
      };
      get_google_connection_credentials: {
        Args: { p_connection_id: string };
        Returns: {
          auth_tag: string;
          encrypted_refresh_token: string;
          iv: string;
          key_version: number;
        }[];
      };
      mark_task_trello_link_status: {
        Args: {
          p_error_category?: string;
          p_sync_state: string;
          p_task_link_id: string;
        };
        Returns: undefined;
      };
      mark_trello_board_link_status: {
        Args: {
          p_board_link_id: string;
          p_error_category?: string;
          p_sync_state: string;
        };
        Returns: undefined;
      };
      record_google_drive_folder_verification: {
        Args: {
          p_actual_name?: string;
          p_error_category?: string;
          p_id: string;
          p_status: string;
        };
        Returns: {
          actual_last_known_name: string | null;
          application_marker: string;
          archived_at: string | null;
          created_at: string;
          created_by: string;
          expected_name: string;
          external_created_at: string | null;
          external_folder_id: string | null;
          external_modified_at: string | null;
          folder_kind: string;
          google_connection_id: string;
          id: string;
          last_error_category: string | null;
          last_verification_status: string | null;
          last_verified_at: string | null;
          operation_id: string | null;
          organization_id: string;
          parent_mapping_id: string | null;
          project_id: string | null;
          provisioning_state: string;
          reservation_expires_at: string | null;
          updated_at: string;
        };
        SetofOptions: {
          from: "*";
          to: "google_drive_folders";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      record_google_form_verification: {
        Args: {
          p_actual_drive_file_name?: string;
          p_error_category?: string;
          p_id: string;
          p_last_known_revision_id?: string;
          p_publish_state?: string;
          p_status: string;
        };
        Returns: {
          actual_last_known_drive_file_name: string | null;
          application_marker: string;
          approved_title: string;
          archived_at: string | null;
          created_at: string;
          created_by: string;
          destination_folder_mapping_id: string;
          expected_drive_file_name: string;
          external_created_at: string | null;
          external_drive_file_id: string | null;
          external_form_id: string | null;
          external_modified_at: string | null;
          form_kind: string;
          google_connection_id: string;
          id: string;
          last_error_category: string | null;
          last_known_revision_id: string | null;
          last_verification_status: string | null;
          last_verified_at: string | null;
          operation_id: string | null;
          organization_id: string;
          project_id: string;
          provisioning_state: string;
          publish_state: string;
          reservation_expires_at: string | null;
          template_digest: string;
          template_key: string;
          template_version: number;
          temporary_document_name: string;
          updated_at: string;
        };
        SetofOptions: {
          from: "*";
          to: "google_forms";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      record_google_verification: {
        Args: {
          p_connection_id: string;
          p_error_category?: string;
          p_granted_scopes?: string[];
          p_result: string;
        };
        Returns: {
          connected_at: string;
          connected_by: string;
          created_at: string;
          disconnected_at: string | null;
          disconnected_by: string | null;
          google_account_email: string;
          google_account_id: string;
          granted_scopes: string[];
          id: string;
          last_error_category: string | null;
          last_verification_result: string | null;
          last_verified_at: string | null;
          organization_id: string;
          reauthorized_at: string | null;
          reauthorized_by: string | null;
          status: string;
          updated_at: string;
        };
        SetofOptions: {
          from: "*";
          to: "google_connections";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      record_task_reconciliation_check: {
        Args: {
          p_checked_at?: string;
          p_status: string;
          p_task_link_id: string;
        };
        Returns: undefined;
      };
      release_trello_outbox_claim: {
        Args: { p_outbox_id: string };
        Returns: undefined;
      };
      repair_task_trello_link_mapping: {
        Args: {
          p_new_external_card_id: string;
          p_new_external_card_url: string;
          p_task_link_id: string;
        };
        Returns: undefined;
      };
      reserve_google_drive_folder: {
        Args: {
          p_application_marker: string;
          p_expected_name: string;
          p_external_folder_id: string;
          p_folder_kind: string;
          p_google_connection_id: string;
          p_lease_seconds?: number;
          p_operation_id: string;
          p_parent_mapping_id?: string;
          p_project_id?: string;
        };
        Returns: {
          actual_last_known_name: string | null;
          application_marker: string;
          archived_at: string | null;
          created_at: string;
          created_by: string;
          expected_name: string;
          external_created_at: string | null;
          external_folder_id: string | null;
          external_modified_at: string | null;
          folder_kind: string;
          google_connection_id: string;
          id: string;
          last_error_category: string | null;
          last_verification_status: string | null;
          last_verified_at: string | null;
          operation_id: string | null;
          organization_id: string;
          parent_mapping_id: string | null;
          project_id: string | null;
          provisioning_state: string;
          reservation_expires_at: string | null;
          updated_at: string;
        };
        SetofOptions: {
          from: "*";
          to: "google_drive_folders";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      reserve_google_form: {
        Args: {
          p_application_marker: string;
          p_approved_title: string;
          p_destination_folder_mapping_id: string;
          p_expected_drive_file_name: string;
          p_form_kind?: string;
          p_google_connection_id: string;
          p_lease_seconds?: number;
          p_operation_id: string;
          p_project_id: string;
          p_template_digest: string;
          p_template_key: string;
          p_template_version: number;
          p_temporary_document_name: string;
        };
        Returns: {
          actual_last_known_drive_file_name: string | null;
          application_marker: string;
          approved_title: string;
          archived_at: string | null;
          created_at: string;
          created_by: string;
          destination_folder_mapping_id: string;
          expected_drive_file_name: string;
          external_created_at: string | null;
          external_drive_file_id: string | null;
          external_form_id: string | null;
          external_modified_at: string | null;
          form_kind: string;
          google_connection_id: string;
          id: string;
          last_error_category: string | null;
          last_known_revision_id: string | null;
          last_verification_status: string | null;
          last_verified_at: string | null;
          operation_id: string | null;
          organization_id: string;
          project_id: string;
          provisioning_state: string;
          publish_state: string;
          reservation_expires_at: string | null;
          template_digest: string;
          template_key: string;
          template_version: number;
          temporary_document_name: string;
          updated_at: string;
        };
        SetofOptions: {
          from: "*";
          to: "google_forms";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      reserve_task_trello_link: {
        Args: { p_board_link_id: string; p_task_id: string };
        Returns: {
          is_new: boolean;
          sync_marker: string;
          sync_state: string;
          task_link_id: string;
        }[];
      };
      reserve_trello_board: {
        Args: { p_external_workspace_id?: string; p_project_id?: string };
        Returns: {
          board_link_id: string;
          is_new: boolean;
          provisioning_marker: string;
          sync_state: string;
        }[];
      };
      transfer_project_manager: {
        Args: {
          p_manager_code: string;
          p_project_code: string;
          p_reason?: string;
        };
        Returns: undefined;
      };
      transition_google_form_state: {
        Args: {
          p_actual_drive_file_name?: string;
          p_error_category?: string;
          p_external_drive_file_id?: string;
          p_external_form_id?: string;
          p_id: string;
          p_last_known_revision_id?: string;
          p_lease_seconds?: number;
          p_next_state: string;
          p_operation_id: string;
        };
        Returns: {
          actual_last_known_drive_file_name: string | null;
          application_marker: string;
          approved_title: string;
          archived_at: string | null;
          created_at: string;
          created_by: string;
          destination_folder_mapping_id: string;
          expected_drive_file_name: string;
          external_created_at: string | null;
          external_drive_file_id: string | null;
          external_form_id: string | null;
          external_modified_at: string | null;
          form_kind: string;
          google_connection_id: string;
          id: string;
          last_error_category: string | null;
          last_known_revision_id: string | null;
          last_verification_status: string | null;
          last_verified_at: string | null;
          operation_id: string | null;
          organization_id: string;
          project_id: string;
          provisioning_state: string;
          publish_state: string;
          reservation_expires_at: string | null;
          template_digest: string;
          template_key: string;
          template_version: number;
          temporary_document_name: string;
          updated_at: string;
        };
        SetofOptions: {
          from: "*";
          to: "google_forms";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      update_task_assignment: {
        Args: { p_responsible_user_id?: string; p_task_id: string };
        Returns: undefined;
      };
      update_task_due_date: {
        Args: { p_due_date?: string; p_due_time?: string; p_task_id: string };
        Returns: undefined;
      };
      update_task_status: {
        Args: { p_new_status: string; p_reason?: string; p_task_id: string };
        Returns: undefined;
      };
      upsert_google_connection: {
        Args: {
          p_auth_tag: string;
          p_encrypted_refresh_token: string;
          p_google_account_email: string;
          p_google_account_id: string;
          p_granted_scopes: string[];
          p_iv: string;
          p_key_version: number;
        };
        Returns: {
          connected_at: string;
          connected_by: string;
          created_at: string;
          disconnected_at: string | null;
          disconnected_by: string | null;
          google_account_email: string;
          google_account_id: string;
          granted_scopes: string[];
          id: string;
          last_error_category: string | null;
          last_verification_result: string | null;
          last_verified_at: string | null;
          organization_id: string;
          reauthorized_at: string | null;
          reauthorized_by: string | null;
          status: string;
          updated_at: string;
        };
        SetofOptions: {
          from: "*";
          to: "google_connections";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      upsert_google_form_item_mapping: {
        Args: {
          p_expected_index: number;
          p_external_item_id?: string;
          p_external_question_id?: string;
          p_google_form_mapping_id: string;
          p_item_key: string;
          p_item_type: string;
          p_required: boolean;
          p_section_key: string;
          p_structural_digest: string;
          p_template_version: number;
        };
        Returns: {
          archived_at: string | null;
          created_at: string;
          expected_index: number;
          external_item_id: string | null;
          external_question_id: string | null;
          google_form_mapping_id: string;
          id: string;
          item_key: string;
          item_type: string;
          organization_id: string;
          required: boolean;
          section_key: string;
          structural_digest: string;
          template_version: number;
          updated_at: string;
        };
        SetofOptions: {
          from: "*";
          to: "google_form_items";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<
  keyof Database,
  "public"
>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const;
