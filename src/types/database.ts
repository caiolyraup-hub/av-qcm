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
          manager_code?: string;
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
          project_code?: string;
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
      current_app_user_id: { Args: never; Returns: string };
      current_organization_id: { Args: never; Returns: string };
      current_user_can_access_project: {
        Args: { target_project_id: string };
        Returns: boolean;
      };
      current_user_can_manage_project: {
        Args: { target_project_id: string };
        Returns: boolean;
      };
      current_user_has_role: { Args: { role_key: string }; Returns: boolean };
      current_user_is_admin: { Args: never; Returns: boolean };
      current_user_is_owner: { Args: never; Returns: boolean };
      current_user_is_owner_or_admin: { Args: never; Returns: boolean };
      next_manager_code: { Args: never; Returns: string };
      next_project_code: { Args: never; Returns: string };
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
