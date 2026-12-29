// Hand-written mirror of supabase/migrations/0001_init.sql.
// Once a real project exists, prefer regenerating this with:
//   npx supabase gen types typescript --project-id <ref> > src/types/database.ts

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          email: string;
          display_name: string | null;
          avatar_url: string | null;
          banned: boolean;
          created_at: string;
          signup_source: Record<string, unknown> | null;
        };
        Insert: {
          id: string;
          email: string;
          display_name?: string | null;
          avatar_url?: string | null;
        };
        Update: Partial<{
          display_name: string | null;
          avatar_url: string | null;
        }>;
        Relationships: [];
      };
      trips: {
        Row: {
          id: string;
          name: string;
          start_date: string;
          end_date: string;
          base_currency: string;
          owner_id: string;
          join_code: string;
          archived: boolean;
          frozen: boolean;
          closed: boolean;
          destination: string | null;
          stops: unknown;
          checklist?: unknown;
          notes?: unknown;
          passes?: unknown;
          fx_config?: unknown;
          member_roles?: Record<string, string> | null;
          split_exclusion_defaults?: Record<string, string[]> | null;
          member_weights?: Record<string, number> | null;
          member_covers?: Record<string, string> | null;
          category_order?: string[] | null;
          share_token: string | null;
          share_enabled: boolean;
          share_expires_at: string | null;
          share_view_count: number;
          closeout_pulse: string | null;
          closeout_pulse_at: string | null;
          splitwise_imported_at: string | null;
          splitwise_import_count: number | null;
          approval_threshold: number | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          start_date: string;
          end_date: string;
          base_currency?: string;
          owner_id: string;
          join_code?: string;
          archived?: boolean;
          frozen?: boolean;
          closed?: boolean;
          destination?: string | null;
          stops?: unknown;
          checklist?: unknown;
          notes?: unknown;
          passes?: unknown;
          fx_config?: unknown;
          member_roles?: Record<string, string> | null;
          split_exclusion_defaults?: Record<string, string[]> | null;
          member_weights?: Record<string, number> | null;
          member_covers?: Record<string, string> | null;
          category_order?: string[] | null;
        };
        Update: Partial<{
          name: string;
          start_date: string;
          end_date: string;
          base_currency: string;
          archived: boolean;
          frozen: boolean;
          closed: boolean;
          destination: string | null;
          stops: unknown;
          checklist?: unknown;
          notes?: unknown;
          passes?: unknown;
          fx_config?: unknown;
          member_roles?: Record<string, string> | null;
          split_exclusion_defaults?: Record<string, string[]> | null;
          member_weights?: Record<string, number> | null;
          member_covers?: Record<string, string> | null;
          category_order?: string[] | null;
          share_token: string | null;
          share_enabled: boolean;
          share_expires_at: string | null;
          approval_threshold: number | null;
          updated_at: string;
        }>;
        Relationships: [];
      };
      trip_mutes: {
        Row: {
          user_id: string;
          trip_id: string;
          created_at: string;
        };
        Insert: {
          user_id: string;
          trip_id: string;
        };
        Update: Partial<{
          user_id: string;
          trip_id: string;
        }>;
        Relationships: [];
      };
      trip_itinerary_items: {
        Row: {
          id: string;
          trip_id: string;
          date: string;
          time: string | null;
          title: string;
          category: string;
          location: string | null;
          notes: string | null;
          completed: boolean;
          cost_estimate: number | null;
          linked_expense_id: string | null;
          created_at: number;
          updated_at: number;
          deleted_at: number | null;
        };
        Insert: {
          id: string;
          trip_id: string;
          date: string;
          time?: string | null;
          title: string;
          category?: string;
          location?: string | null;
          notes?: string | null;
          completed?: boolean;
          cost_estimate?: number | null;
          linked_expense_id?: string | null;
          created_at?: number;
          updated_at?: number;
          deleted_at?: number | null;
        };
        Update: Partial<{
          date: string;
          time: string | null;
          title: string;
          category: string;
          location: string | null;
          notes: string | null;
          completed: boolean;
          cost_estimate: number | null;
          linked_expense_id: string | null;
          updated_at: number;
          deleted_at: number | null;
        }>;
        Relationships: [];
      };
      trip_collab_signals: {
        Row: {
          trip_id: string;
          revision: number;
          updated_at: string;
        };
        Insert: {
          trip_id: string;
          revision?: number;
          updated_at?: string;
        };
        Update: Partial<{
          revision: number;
          updated_at: string;
        }>;
        Relationships: [];
      };
      notification_digest_prefs: {
        Row: {
          user_id: string;
          enabled: boolean;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          enabled?: boolean;
          updated_at?: string;
        };
        Update: Partial<{
          enabled: boolean;
          updated_at: string;
        }>;
        Relationships: [];
      };
      quiet_hours_prefs: {
        Row: {
          user_id: string;
          enabled: boolean;
          start_time: string;
          end_time: string;
          timezone: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          enabled?: boolean;
          start_time?: string;
          end_time?: string;
          timezone?: string;
          updated_at?: string;
        };
        Update: Partial<{
          enabled: boolean;
          start_time: string;
          end_time: string;
          timezone: string;
          updated_at: string;
        }>;
        Relationships: [];
      };
      notification_type_prefs: {
        Row: {
          user_id: string;
          expenses: boolean;
          payments: boolean;
          members: boolean;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          expenses?: boolean;
          payments?: boolean;
          members?: boolean;
          updated_at?: string;
        };
        Update: Partial<{
          expenses: boolean;
          payments: boolean;
          members: boolean;
          updated_at: string;
        }>;
        Relationships: [];
      };
      member_locations: {
        Row: {
          id: string;
          trip_id: string;
          member_id: string;
          user_id: string;
          lat: number;
          lng: number;
          share_token: string;
          is_sharing: boolean;
          expires_at: string | null;
          updated_at: string;
        };
        Insert: {
          id?: string;
          trip_id: string;
          member_id: string;
          user_id: string;
          lat: number;
          lng: number;
          share_token?: string;
          is_sharing?: boolean;
          expires_at?: string | null;
          updated_at?: string;
        };
        Update: Partial<{
          lat: number;
          lng: number;
          share_token: string;
          is_sharing: boolean;
          expires_at: string | null;
          updated_at: string;
        }>;
        Relationships: [];
      };
      members: {
        Row: {
          id: string;
          trip_id: string;
          name: string;
          email: string | null;
          archived: boolean;
          linked_user_id: string | null;
          join_date: string | null;
          leave_date: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          trip_id: string;
          name: string;
          email?: string | null;
          archived?: boolean;
          linked_user_id?: string;
        };
        Update: Partial<{
          name: string;
          email: string | null;
          archived: boolean;
          linked_user_id: string | null;
          join_date: string | null;
          leave_date: string | null;
          updated_at: string;
        }>;
        Relationships: [
          {
            foreignKeyName: 'members_linked_user_id_fkey';
            columns: ['linked_user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      groups: {
        Row: {
          id: string;
          trip_id: string;
          name: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          trip_id: string;
          name: string;
        };
        Update: Partial<{ name: string; updated_at: string }>;
        Relationships: [];
      };
      group_members: {
        Row: { group_id: string; member_id: string };
        Insert: { group_id: string; member_id: string };
        Update: Partial<{ group_id: string; member_id: string }>;
        Relationships: [];
      };
      categories: {
        Row: {
          id: string;
          trip_id: string;
          name: string;
          icon: string | null;
          is_custom: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          trip_id: string;
          name: string;
          icon?: string | null;
          is_custom?: boolean;
        };
        Update: Partial<{ name: string; icon: string | null }>;
        Relationships: [];
      };
      expenses: {
        Row: {
          id: string;
          trip_id: string;
          title: string;
          amount: number;
          currency: string;
          category: string;
          date: string;
          paid_by: string;
          paid_by_shares: Record<string, number> | null;
          split_mode: 'equal' | 'equalUnit' | 'custom' | 'exact' | 'percentage' | 'itemized';
          split_member_ids: string[];
          split_config: Record<string, number> | null;
          itemized_config?: unknown | null;
          resolved_shares: Record<string, number>;
          receipt_path: string | null;
          photo_paths: string[] | null;
          disputed_at: string | null;
          disputed_by_user_id: string | null;
          dispute_note: string | null;
          settlement_confirmed_at: string | null;
          settlement_confirmed_by_user_id: string | null;
          approval_status: 'confirmed' | 'pending_approval';
          approved_by_user_id: string | null;
          is_settlement: boolean;
          created_by_user_id: string | null;
          location?: { lat: number; lng: number; placeName?: string } | null;
          deleted_at: string | null;
          deleted_by_user_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          trip_id: string;
          title: string;
          amount: number;
          currency: string;
          category: string;
          date: string;
          paid_by: string;
          paid_by_shares?: Record<string, number> | null;
          split_mode: 'equal' | 'equalUnit' | 'custom' | 'exact' | 'percentage' | 'itemized';
          split_member_ids: string[];
          split_config?: Record<string, number> | null;
          itemized_config?: unknown | null;
          resolved_shares: Record<string, number>;
          receipt_path?: string | null;
          photo_paths?: string[] | null;
          location?: { lat: number; lng: number; placeName?: string } | null;
          is_settlement?: boolean;
          approval_status?: 'confirmed' | 'pending_approval';
          created_by_user_id: string;
        };
        Update: Partial<{
          title: string;
          amount: number;
          currency: string;
          category: string;
          date: string;
          paid_by: string;
          paid_by_shares: Record<string, number> | null;
          split_mode: 'equal' | 'equalUnit' | 'custom' | 'exact' | 'percentage' | 'itemized';
          split_member_ids: string[];
          split_config: Record<string, number> | null;
          itemized_config?: unknown | null;
          resolved_shares: Record<string, number>;
          receipt_path: string | null;
          photo_paths: string[] | null;
          disputed_at: string | null;
          disputed_by_user_id: string | null;
          dispute_note: string | null;
          settlement_confirmed_at: string | null;
          settlement_confirmed_by_user_id: string | null;
          approval_status: 'confirmed' | 'pending_approval';
          approved_by_user_id: string | null;
          location: { lat: number; lng: number; placeName?: string } | null;
          deleted_at: string | null;
          deleted_by_user_id: string | null;
          updated_at: string;
        }>;
        Relationships: [];
      };
      trip_messages: {
        Row: {
          id: string;
          trip_id: string;
          member_id: string;
          body: string;
          kind: string;
          payload: Record<string, unknown> | null;
          created_at: string;
          updated_at: string;
          edited_at: string | null;
          deleted_at: string | null;
          reply_to_id: string | null;
          reactions: Record<string, string[]> | null;
          is_pinned: boolean | null;
        };
        Insert: {
          id?: string;
          trip_id: string;
          member_id: string;
          body: string;
          kind?: string;
          payload?: Record<string, unknown> | null;
          created_at?: string;
          edited_at?: string | null;
          deleted_at?: string | null;
          reply_to_id?: string | null;
          reactions?: Record<string, string[]> | null;
          is_pinned?: boolean | null;
        };
        Update: Partial<{
          body: string;
          kind: string;
          payload: Record<string, unknown> | null;
          edited_at: string | null;
          deleted_at: string | null;
          reply_to_id: string | null;
          reactions: Record<string, string[]> | null;
          is_pinned: boolean | null;
        }>;
        Relationships: [];
      };
      trip_chat_read_cursors: {
        Row: {
          trip_id: string;
          member_id: string;
          last_read_at: string;
          last_message_id: string | null;
        };
        Insert: {
          trip_id: string;
          member_id: string;
          last_read_at?: string;
          last_message_id?: string | null;
        };
        Update: Partial<{
          last_read_at: string;
          last_message_id: string | null;
        }>;
        Relationships: [];
      };
      device_push_tokens: {
        Row: {
          id: string;
          user_id: string;
          platform: 'ios' | 'android';
          fcm_token: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          platform: 'ios' | 'android';
          fcm_token: string;
        };
        Update: Partial<{
          platform: 'ios' | 'android';
          fcm_token: string;
          updated_at: string;
        }>;
        Relationships: [
          {
            foreignKeyName: 'device_push_tokens_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      notifications: {
        Row: {
          id: string;
          user_id: string;
          trip_id: string | null;
          title: string;
          body: string;
          data: Record<string, string> | null;
          read: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          trip_id?: string | null;
          title: string;
          body: string;
          data?: Record<string, string> | null;
          read?: boolean;
        };
        Update: Partial<{
          read: boolean;
        }>;
        Relationships: [
          {
            foreignKeyName: 'notifications_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'notifications_trip_id_fkey';
            columns: ['trip_id'];
            isOneToOne: false;
            referencedRelation: 'trips';
            referencedColumns: ['id'];
          },
        ];
      };
      bugs: {
        Row: {
          id: string;
          title: string;
          description: string;
          severity: 'critical' | 'high' | 'medium' | 'low';
          category:
            | 'offline-sync'
            | 'splits-math'
            | 'ui-ux'
            | 'navigation'
            | 'auth'
            | 'receipts-camera'
            | 'p2p-sync'
            | 'performance'
            | 'general';
          status: 'open' | 'in_progress' | 'resolved' | 'wont_fix';
          found_by: string;
          environment: {
            platform: 'web' | 'android' | 'ios';
            browser?: string;
            isOnline: boolean;
            appVersion: string;
            route?: string;
          };
          repro_steps: string[];
          expected_behavior: string;
          actual_behavior: string;
          diagnostics: {
            stackTrace?: string;
            consoleLogs?: string[];
            syncQueueLength?: number;
            activeTripId?: string;
            screenshot?: string;
          } | null;
          assignee: string | null;
          github_sha: string | null;
          fingerprint: string | null;
          activity: { at: string; by: string; action: string; note?: string }[] | null;
          created_at: string;
          updated_at: string;
          resolved_at: string | null;
          resolved_by: string | null;
          resolution_note: string | null;
        };
        Insert: {
          id: string;
          title: string;
          description?: string;
          severity: 'critical' | 'high' | 'medium' | 'low';
          category:
            | 'offline-sync'
            | 'splits-math'
            | 'ui-ux'
            | 'navigation'
            | 'auth'
            | 'receipts-camera'
            | 'p2p-sync'
            | 'performance'
            | 'general';
          status?: 'open' | 'in_progress' | 'resolved' | 'wont_fix';
          found_by?: string;
          environment?: {
            platform: 'web' | 'android' | 'ios';
            browser?: string;
            isOnline: boolean;
            appVersion: string;
            route?: string;
          };
          repro_steps?: string[];
          expected_behavior?: string;
          actual_behavior?: string;
          diagnostics?: {
            stackTrace?: string;
            consoleLogs?: string[];
            syncQueueLength?: number;
            activeTripId?: string;
            screenshot?: string;
          } | null;
          assignee?: string | null;
          github_sha?: string | null;
          fingerprint?: string | null;
          activity?: { at: string; by: string; action: string; note?: string }[] | null;
        };
        Update: Partial<{
          title: string;
          description: string;
          severity: 'critical' | 'high' | 'medium' | 'low';
          category:
            | 'offline-sync'
            | 'splits-math'
            | 'ui-ux'
            | 'navigation'
            | 'auth'
            | 'receipts-camera'
            | 'p2p-sync'
            | 'performance'
            | 'general';
          status: 'open' | 'in_progress' | 'resolved' | 'wont_fix';
          resolved_by: string | null;
          resolution_note: string | null;
          resolved_at: string | null;
          updated_at: string;
          assignee: string | null;
          github_sha: string | null;
          fingerprint: string | null;
          activity: { at: string; by: string; action: string; note?: string }[] | null;
        }>;
        Relationships: [];
      };
      security_audit_logs: {
        Row: {
          id: string;
          trip_id: string | null;
          actor_user_id: string | null;
          action: string;
          details: unknown;
          created_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      feature_flag_overrides: {
        Row: {
          scope: 'global' | 'trip' | 'user';
          scope_id: string;
          flag_key: string;
          value: boolean;
          updated_at: string;
          updated_by: string | null;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      features: {
        Row: {
          id: string;
          title: string;
          description: string;
          category: 'ui-ux' | 'analytics' | 'admin' | 'sync' | 'notifications' | 'security' | 'performance' | 'native' | 'general';
          status: 'requested' | 'planned' | 'in_progress' | 'shipped' | 'wont_do';
          requested_by: string;
          environment: Record<string, unknown>;
          created_at: string;
          updated_at: string;
          shipped_at: string | null;
          shipped_by: string | null;
          shipped_note: string | null;
          linked_flag_key: string | null;
        };
        Insert: {
          id: string;
          title: string;
          description?: string;
          category: 'ui-ux' | 'analytics' | 'admin' | 'sync' | 'notifications' | 'security' | 'performance' | 'native' | 'general';
          status?: 'requested' | 'planned' | 'in_progress' | 'shipped' | 'wont_do';
          requested_by?: string;
          environment?: Record<string, unknown>;
        };
        Update: Partial<{
          title: string;
          description: string;
          category: 'ui-ux' | 'analytics' | 'admin' | 'sync' | 'notifications' | 'security' | 'performance' | 'native' | 'general';
          status: 'requested' | 'planned' | 'in_progress' | 'shipped' | 'wont_do';
          updated_at: string;
          shipped_at: string | null;
          shipped_by: string | null;
          shipped_note: string | null;
          linked_flag_key: string | null;
        }>;
        Relationships: [];
      };
      app_config: {
        Row: {
          key: string;
          value: unknown;
          updated_at: string;
          updated_by: string | null;
        };
        Insert: {
          key: string;
          value: unknown;
          updated_by?: string | null;
        };
        Update: Partial<{
          value: unknown;
          updated_at: string;
          updated_by: string | null;
        }>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      lookup_profile_by_email: {
        Args: { p_email: string };
        Returns: {
          id: string;
          display_name: string | null;
          avatar_url: string | null;
        }[];
      };
      lookup_trip_by_join_code: {
        Args: { p_code: string };
        Returns: {
          trip_id: string;
          trip_name: string;
          is_admin: boolean;
          my_member_id: string | null;
          member_id: string | null;
          member_name: string | null;
        }[];
      };
      preview_trip_by_join_code: {
        Args: { p_code: string };
        Returns: {
          trip_name: string;
          start_date: string;
          end_date: string;
          member_first_names: string[];
        }[];
      };
      claim_trip_member: {
        Args: { p_member_id: string };
        Returns: boolean;
      };
      is_superadmin: {
        Args: Record<string, never>;
        Returns: boolean;
      };
      report_bug: {
        Args: {
          p_title: string;
          p_description: string;
          p_severity: string;
          p_category: string;
          p_found_by: string;
          p_environment: Record<string, unknown>;
          p_repro_steps: string[];
          p_expected_behavior: string;
          p_actual_behavior: string;
          p_diagnostics: Record<string, unknown>;
          p_fingerprint?: string | null;
        };
        Returns: {
          id: string;
          title: string;
          description: string;
          severity: 'critical' | 'high' | 'medium' | 'low';
          category:
            | 'offline-sync'
            | 'splits-math'
            | 'ui-ux'
            | 'navigation'
            | 'auth'
            | 'receipts-camera'
            | 'p2p-sync'
            | 'performance'
            | 'general';
          status: 'open' | 'in_progress' | 'resolved' | 'wont_fix';
          found_by: string;
          environment: {
            platform: 'web' | 'android' | 'ios';
            browser?: string;
            isOnline: boolean;
            appVersion: string;
            route?: string;
          };
          repro_steps: string[];
          expected_behavior: string;
          actual_behavior: string;
          diagnostics: {
            stackTrace?: string;
            consoleLogs?: string[];
            syncQueueLength?: number;
            activeTripId?: string;
            screenshot?: string;
          } | null;
          assignee: string | null;
          github_sha: string | null;
          fingerprint: string | null;
          activity: { at: string; by: string; action: string; note?: string }[] | null;
          created_at: string;
          updated_at: string;
          resolved_at: string | null;
          resolved_by: string | null;
          resolution_note: string | null;
        };
      };
      list_my_bug_reports: {
        Args: Record<string, never>;
        Returns: {
          id: string;
          title: string;
          status: string;
          severity: string;
          created_at: string;
          updated_at: string;
        }[];
      };
      set_user_banned: {
        Args: { p_user_id: string; p_banned: boolean };
        Returns: void;
      };
      delete_user: {
        Args: { p_user_id: string };
        Returns: void;
      };
      delete_own_account: {
        Args: Record<string, never>;
        Returns: void;
      };
      get_app_config: {
        Args: Record<string, never>;
        Returns: { key: string; value: unknown; updated_at: string; updated_by: string | null }[];
      };
      set_app_config: {
        Args: { p_key: string; p_value: unknown };
        Returns: { key: string; value: unknown; updated_at: string; updated_by: string | null };
      };
      get_app_flag: {
        Args: { p_key: string };
        Returns: unknown;
      };
      broadcast_notification: {
        Args: { p_title: string; p_body: string; p_trip_id?: string | null };
        Returns: number;
      };
      purge_recycle_bin_older_than: {
        Args: { p_days?: number };
        Returns: number;
      };
      get_superadmin_ids: {
        Args: Record<string, never>;
        Returns: string[];
      };
      edit_trip_message: {
        Args: { p_message_id: string; p_body: string };
        Returns: {
          id: string;
          trip_id: string;
          member_id: string;
          body: string;
          created_at: string;
          edited_at: string | null;
          deleted_at: string | null;
        };
      };
      get_shared_location: {
        Args: { p_token: string };
        Returns: {
          member_name: string;
          trip_name: string;
          lat: number;
          lng: number;
          updated_at: string;
          expires_at: string | null;
        }[];
      };
      flag_expense_dispute: {
        Args: { p_expense_id: string; p_note?: string | null };
        Returns: Database['public']['Tables']['expenses']['Row'];
      };
      resolve_expense_dispute: {
        Args: { p_expense_id: string };
        Returns: Database['public']['Tables']['expenses']['Row'];
      };
      confirm_settlement: {
        Args: { p_expense_id: string };
        Returns: Database['public']['Tables']['expenses']['Row'];
      };
      approve_expense: {
        Args: { p_expense_id: string };
        Returns: Database['public']['Tables']['expenses']['Row'];
      };
      set_trip_collab_field: {
        Args: { p_trip_id: string; p_field: string; p_value: unknown };
        Returns: undefined;
      };
      get_trip_share: {
        Args: { p_token: string };
        Returns: {
          trip_name: string;
          start_date: string;
          end_date: string;
          destination: string | null;
          member_count: number;
          expense_count: number;
          spend_by_currency: Record<string, number>;
        }[];
      };
      record_trip_share_view: {
        Args: { p_token: string };
        Returns: number;
      };
      get_public_growth_flags: {
        Args: Record<string, never>;
        Returns: { enableInviteConversion: boolean; enableGrowthTelemetry: boolean };
      };
      record_join_preview: {
        Args: { p_code: string };
        Returns: void;
      };
      admin_retention_cohorts: {
        Args: { p_weeks?: number };
        Returns: {
          cohort_week: string;
          cohort_size: number;
          d1_eligible: number; d1_retained: number;
          d7_eligible: number; d7_retained: number;
          d30_eligible: number; d30_retained: number;
        }[];
      };
      admin_repeat_creator_rate: {
        Args: Record<string, never>;
        Returns: { creators_eligible: number; repeat_creators: number }[];
      };
      admin_reliability_summary: {
        Args: { p_days?: number };
        Returns: { platform: string; app_version: string; event: string; events: number; users: number }[];
      };
      submit_feature_request: {
        Args: {
          p_title: string;
          p_description: string;
          p_category: string;
          p_requested_by: string;
          p_environment: Record<string, unknown>;
        };
        Returns: {
          id: string;
          title: string;
          description: string;
          category: 'ui-ux' | 'analytics' | 'admin' | 'sync' | 'notifications' | 'security' | 'performance' | 'native' | 'general';
          status: 'requested' | 'planned' | 'in_progress' | 'shipped' | 'wont_do';
          requested_by: string;
          environment: Record<string, unknown>;
          created_at: string;
          updated_at: string;
          shipped_at: string | null;
          shipped_by: string | null;
          shipped_note: string | null;
          linked_flag_key: string | null;
        };
      };
      get_resolved_feature_flags: {
        Args: { p_trip_id?: string | null };
        Returns: { global: Record<string, boolean>; trip: Record<string, boolean>; user: Record<string, boolean> };
      };
      get_all_feature_flag_overrides: {
        Args: Record<string, never>;
        Returns: { scope: 'global' | 'trip' | 'user'; scope_id: string; flag_key: string; value: boolean; updated_at: string; updated_by: string | null }[];
      };
      set_feature_flag_override: {
        Args: { p_scope: string; p_scope_id: string; p_flag_key: string; p_value: boolean | null };
        Returns: void;
      };
      get_notification_stats: {
        Args: Record<string, never>;
        Returns: { total_count: number; read_count: number; last_7d_count: number }[];
      };
      count_recycled_expenses: {
        Args: Record<string, never>;
        Returns: number;
      };
      purge_audit_logs_older_than: {
        Args: { p_days?: number };
        Returns: number;
      };
      log_security_event: {
        Args: { p_trip_id: string | null; p_action: string; p_details?: Record<string, unknown> };
        Returns: void;
      };
      settle_removed_member: {
        Args: {
          p_trip_id: string;
          p_member_id: string;
          p_date: string;
          p_entries: Array<{ from: string; to: string; amount: number; title: string }>;
        };
        Returns: void;
      };
    };
  };
}
