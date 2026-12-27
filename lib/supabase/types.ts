export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      craft_reading: {
        Row: {
          owner_id: string
          topic_slug: string
          status: string
          notes: string | null
          read_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          owner_id: string
          topic_slug: string
          status?: string
          notes?: string | null
          read_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          owner_id?: string
          topic_slug?: string
          status?: string
          notes?: string | null
          read_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "craft_reading_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      craft_runs: {
        Row: {
          id: string
          owner_id: string
          task_id: string
          ticks: Json
          lesson: string | null
          completed_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          owner_id: string
          task_id: string
          ticks?: Json
          lesson?: string | null
          completed_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          owner_id?: string
          task_id?: string
          ticks?: Json
          lesson?: string | null
          completed_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "craft_runs_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "craft_runs_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: true
            referencedRelation: "todo_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      comments: {
        Row: {
          author_id: string
          body: string
          created_at: string
          id: string
          owner_id: string
          parent_id: string | null
          target_id: string
          target_type: Database["public"]["Enums"]["comment_target_type"]
          updated_at: string
        }
        Insert: {
          author_id: string
          body: string
          created_at?: string
          id?: string
          owner_id: string
          parent_id?: string | null
          target_id: string
          target_type: Database["public"]["Enums"]["comment_target_type"]
          updated_at?: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          owner_id?: string
          parent_id?: string | null
          target_id?: string
          target_type?: Database["public"]["Enums"]["comment_target_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "comments_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "comments"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_logs: {
        Row: {
          closing_mood: Database["public"]["Enums"]["evening_mood"] | null
          created_at: string
          daily_intention: string | null
          gratitude: string | null
          gratitude_private: boolean
          id: string
          improvement: string | null
          log_date: string
          morning_energy: number | null
          morning_mood: Database["public"]["Enums"]["morning_mood"] | null
          owner_id: string
          productivity_rating: number | null
          reflection: string | null
          reflection_private: boolean
          sprint_id: string | null
          updated_at: string
          win: string | null
        }
        Insert: {
          closing_mood?: Database["public"]["Enums"]["evening_mood"] | null
          created_at?: string
          daily_intention?: string | null
          gratitude?: string | null
          gratitude_private?: boolean
          id?: string
          improvement?: string | null
          log_date: string
          morning_energy?: number | null
          morning_mood?: Database["public"]["Enums"]["morning_mood"] | null
          owner_id: string
          productivity_rating?: number | null
          reflection?: string | null
          reflection_private?: boolean
          sprint_id?: string | null
          updated_at?: string
          win?: string | null
        }
        Update: {
          closing_mood?: Database["public"]["Enums"]["evening_mood"] | null
          created_at?: string
          daily_intention?: string | null
          gratitude?: string | null
          gratitude_private?: boolean
          id?: string
          improvement?: string | null
          log_date?: string
          morning_energy?: number | null
          morning_mood?: Database["public"]["Enums"]["morning_mood"] | null
          owner_id?: string
          productivity_rating?: number | null
          reflection?: string | null
          reflection_private?: boolean
          sprint_id?: string | null
          updated_at?: string
          win?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "daily_logs_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "daily_logs_sprint_id_fkey"
            columns: ["sprint_id"]
            isOneToOne: false
            referencedRelation: "sprints"
            referencedColumns: ["id"]
          },
        ]
      }
      invites: {
        Row: {
          accepted_at: string | null
          accepted_by: string | null
          created_at: string
          expires_at: string
          id: string
          invite_type: Database["public"]["Enums"]["invite_type"]
          invitee_email: string
          inviter_id: string
          status: Database["public"]["Enums"]["invite_status"]
          token: string
        }
        Insert: {
          accepted_at?: string | null
          accepted_by?: string | null
          created_at?: string
          expires_at: string
          id?: string
          invite_type: Database["public"]["Enums"]["invite_type"]
          invitee_email: string
          inviter_id: string
          status?: Database["public"]["Enums"]["invite_status"]
          token: string
        }
        Update: {
          accepted_at?: string | null
          accepted_by?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          invite_type?: Database["public"]["Enums"]["invite_type"]
          invitee_email?: string
          inviter_id?: string
          status?: Database["public"]["Enums"]["invite_status"]
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "invites_accepted_by_fkey"
            columns: ["accepted_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invites_inviter_id_fkey"
            columns: ["inviter_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_preferences: {
        Row: {
          evening_reminder: boolean
          morning_reminder: boolean
          reminder_time_evening: string
          reminder_time_morning: string
          reviewer_comments: boolean
          timezone: string
          updated_at: string
          user_id: string
          weekly_summary: boolean
        }
        Insert: {
          evening_reminder?: boolean
          morning_reminder?: boolean
          reminder_time_evening?: string
          reminder_time_morning?: string
          reviewer_comments?: boolean
          timezone?: string
          updated_at?: string
          user_id: string
          weekly_summary?: boolean
        }
        Update: {
          evening_reminder?: boolean
          morning_reminder?: boolean
          reminder_time_evening?: string
          reminder_time_morning?: string
          reviewer_comments?: boolean
          timezone?: string
          updated_at?: string
          user_id?: string
          weekly_summary?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "notification_preferences_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      priorities: {
        Row: {
          created_at: string
          daily_log_id: string
          description: string
          id: string
          position: number
          status: Database["public"]["Enums"]["priority_status"]
          target_hours: number
        }
        Insert: {
          created_at?: string
          daily_log_id: string
          description: string
          id?: string
          position: number
          status?: Database["public"]["Enums"]["priority_status"]
          target_hours?: number
        }
        Update: {
          created_at?: string
          daily_log_id?: string
          description?: string
          id?: string
          position?: number
          status?: Database["public"]["Enums"]["priority_status"]
          target_hours?: number
        }
        Relationships: [
          {
            foreignKeyName: "priorities_daily_log_id_fkey"
            columns: ["daily_log_id"]
            isOneToOne: false
            referencedRelation: "daily_logs"
            referencedColumns: ["id"]
          },
        ]
      }
      recurring_templates: {
        Row: {
          category: Database["public"]["Enums"]["task_category"]
          created_at: string
          id: string
          is_active: boolean
          name: string
          owner_id: string
          target_hours: number
          updated_at: string
        }
        Insert: {
          category: Database["public"]["Enums"]["task_category"]
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          owner_id: string
          target_hours?: number
          updated_at?: string
        }
        Update: {
          category?: Database["public"]["Enums"]["task_category"]
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          owner_id?: string
          target_hours?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "recurring_templates_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      reviewer_relationships: {
        Row: {
          created_at: string
          id: string
          owner_id: string
          reviewer_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          owner_id: string
          reviewer_id: string
        }
        Update: {
          created_at?: string
          id?: string
          owner_id?: string
          reviewer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reviewer_relationships_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviewer_relationships_reviewer_id_fkey"
            columns: ["reviewer_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      sprints: {
        Row: {
          created_at: string
          id: string
          notes: string | null
          owner_id: string
          reflection_improve: string | null
          reflection_lesson: string | null
          reflection_went_well: string | null
          updated_at: string
          week_start_date: string
        }
        Insert: {
          created_at?: string
          id?: string
          notes?: string | null
          owner_id: string
          reflection_improve?: string | null
          reflection_lesson?: string | null
          reflection_went_well?: string | null
          updated_at?: string
          week_start_date: string
        }
        Update: {
          created_at?: string
          id?: string
          notes?: string | null
          owner_id?: string
          reflection_improve?: string | null
          reflection_lesson?: string | null
          reflection_went_well?: string | null
          updated_at?: string
          week_start_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "sprints_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      tasks: {
        Row: {
          category: Database["public"]["Enums"]["task_category"]
          created_at: string
          id: string
          is_recurring: boolean
          name: string
          owner_id: string
          position: number
          sprint_id: string
          goal_id: string | null
          target_hours: number
          template_id: string | null
          updated_at: string
        }
        Insert: {
          category: Database["public"]["Enums"]["task_category"]
          created_at?: string
          id?: string
          is_recurring?: boolean
          name: string
          owner_id: string
          position?: number
          sprint_id: string
          goal_id?: string | null
          target_hours?: number
          template_id?: string | null
          updated_at?: string
        }
        Update: {
          category?: Database["public"]["Enums"]["task_category"]
          created_at?: string
          id?: string
          is_recurring?: boolean
          name?: string
          owner_id?: string
          position?: number
          sprint_id?: string
          goal_id?: string | null
          target_hours?: number
          template_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tasks_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_sprint_id_fkey"
            columns: ["sprint_id"]
            isOneToOne: false
            referencedRelation: "sprints"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_goal_id_fkey"
            columns: ["goal_id"]
            isOneToOne: false
            referencedRelation: "goals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "recurring_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      goal_levers: {
        Row: {
          id: string
          goal_id: string
          owner_id: string
          title: string
          source: string
          period: string
          target: number
          floor: number
          position: number
          archived_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          goal_id: string
          owner_id: string
          title: string
          source?: string
          period?: string
          target: number
          floor: number
          position?: number
          archived_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          goal_id?: string
          owner_id?: string
          title?: string
          source?: string
          period?: string
          target?: number
          floor?: number
          position?: number
          archived_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      goal_measures: {
        Row: {
          id: string
          goal_id: string
          owner_id: string
          label: string
          kind: string
          role: string
          parent_measure_id: string | null
          unit: string | null
          direction: string
          interpolate: string
          source: string
          source_params: Json
          cadence: string
          baseline_value: number | null
          baseline_on: string | null
          scale: Json
          position: number
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          goal_id: string
          owner_id: string
          label: string
          kind?: string
          role?: string
          parent_measure_id?: string | null
          unit?: string | null
          direction?: string
          interpolate?: string
          source?: string
          source_params?: Json
          cadence?: string
          baseline_value?: number | null
          baseline_on?: string | null
          scale?: Json
          position?: number
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          goal_id?: string
          owner_id?: string
          label?: string
          kind?: string
          role?: string
          parent_measure_id?: string | null
          unit?: string | null
          direction?: string
          interpolate?: string
          source?: string
          source_params?: Json
          cadence?: string
          baseline_value?: number | null
          baseline_on?: string | null
          scale?: Json
          position?: number
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      lever_ticks: {
        Row: {
          lever_id: string
          owner_id: string
          done_on: string
          count: number
          created_at: string
        }
        Insert: {
          lever_id: string
          owner_id: string
          done_on: string
          count?: number
          created_at?: string
        }
        Update: {
          lever_id?: string
          owner_id?: string
          done_on?: string
          count?: number
          created_at?: string
        }
        Relationships: []
      }
      measure_checkpoints: {
        Row: {
          id: string
          measure_id: string
          owner_id: string
          target_date: string
          label: string | null
          min_value: number | null
          max_value: number | null
          relative: boolean
          hold_until: string | null
          kind: string
          shifted_days: number
          created_at: string
        }
        Insert: {
          id?: string
          measure_id: string
          owner_id: string
          target_date: string
          label?: string | null
          min_value?: number | null
          max_value?: number | null
          relative?: boolean
          hold_until?: string | null
          kind?: string
          shifted_days?: number
          created_at?: string
        }
        Update: {
          id?: string
          measure_id?: string
          owner_id?: string
          target_date?: string
          label?: string | null
          min_value?: number | null
          max_value?: number | null
          relative?: boolean
          hold_until?: string | null
          kind?: string
          shifted_days?: number
          created_at?: string
        }
        Relationships: []
      }
      plan_reports: {
        Row: {
          id: string
          owner_id: string
          period: string
          period_start: string
          period_end: string
          as_of: string
          numbers: Json
          words: Json
          proposal: Json | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          owner_id: string
          period: string
          period_start: string
          period_end: string
          as_of: string
          numbers: Json
          words: Json
          proposal?: Json | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          owner_id?: string
          period?: string
          period_start?: string
          period_end?: string
          as_of?: string
          numbers?: Json
          words?: Json
          proposal?: Json | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      measure_readings: {
        Row: {
          id: string
          measure_id: string
          owner_id: string
          measured_on: string
          value: number
          detail: Json | null
          proof_url: string | null
          note: string | null
          created_at: string
        }
        Insert: {
          id?: string
          measure_id: string
          owner_id: string
          measured_on: string
          value: number
          detail?: Json | null
          proof_url?: string | null
          note?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          measure_id?: string
          owner_id?: string
          measured_on?: string
          value?: number
          detail?: Json | null
          proof_url?: string | null
          note?: string | null
          created_at?: string
        }
        Relationships: []
      }
      streams: {
        Row: {
          id: string
          owner_id: string
          name: string
          area: string
          weekly_hours: number | null
          weight: number
          focus: string
          position: number
          archived_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          owner_id: string
          name: string
          area: string
          weekly_hours?: number | null
          weight?: number
          focus?: string
          position?: number
          archived_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          owner_id?: string
          name?: string
          area?: string
          weekly_hours?: number | null
          weight?: number
          focus?: string
          position?: number
          archived_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      time_budgets: {
        Row: {
          owner_id: string
          sleep_hours: number
          job_hours: number
          overhead_hours: number
          created_at: string
          updated_at: string
        }
        Insert: {
          owner_id: string
          sleep_hours?: number
          job_hours?: number
          overhead_hours?: number
          created_at?: string
          updated_at?: string
        }
        Update: {
          owner_id?: string
          sleep_hours?: number
          job_hours?: number
          overhead_hours?: number
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      plan_phases: {
        Row: {
          id: string
          owner_id: string
          position: number
          name: string
          starts_on: string
          ends_on: string
          status: string
          started_at: string | null
          finished_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          owner_id: string
          position: number
          name: string
          starts_on: string
          ends_on: string
          status?: string
          started_at?: string | null
          finished_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          owner_id?: string
          position?: number
          name?: string
          starts_on?: string
          ends_on?: string
          status?: string
          started_at?: string | null
          finished_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      goal_reviews: {
        Row: {
          id: string
          goal_id: string
          owner_id: string
          direction: string
          summary: string
          reasons: Json
          next_step: string
          input_counts: Json
          read_journal: boolean
          created_at: string
        }
        Insert: {
          id?: string
          goal_id: string
          owner_id: string
          direction: string
          summary: string
          reasons?: Json
          next_step?: string
          input_counts?: Json
          read_journal?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          goal_id?: string
          owner_id?: string
          direction?: string
          summary?: string
          reasons?: Json
          next_step?: string
          input_counts?: Json
          read_journal?: boolean
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "goal_reviews_goal_id_fkey"
            columns: ["goal_id"]
            isOneToOne: false
            referencedRelation: "goals"
            referencedColumns: ["id"]
          },
        ]
      }
      goal_steps: {
        Row: {
          id: string
          goal_id: string
          owner_id: string
          title: string
          position: number
          done_at: string | null
          phase_id: string | null
          created_at: string
        }
        Insert: {
          id?: string
          goal_id: string
          owner_id: string
          title: string
          position?: number
          done_at?: string | null
          phase_id?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          goal_id?: string
          owner_id?: string
          title?: string
          position?: number
          done_at?: string | null
          phase_id?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "goal_steps_goal_id_fkey"
            columns: ["goal_id"]
            isOneToOne: false
            referencedRelation: "goals"
            referencedColumns: ["id"]
          },
        ]
      }
      goals: {
        Row: {
          id: string
          owner_id: string
          parent_id: string | null
          title: string
          why: string
          area: string
          horizon: string
          start_date: string
          target_date: string
          track_type: string
          start_value: number | null
          target_value: number | null
          current_value: number | null
          unit: string | null
          status: string
          is_private: boolean
          pinned: boolean
          checkin_every_days: number
          last_checkin_on: string | null
          completed_at: string | null
          extended_at: string | null
          phase_id: string | null
          stream_id: string | null
          level: string | null
          weight: number
          next_step: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          owner_id: string
          parent_id?: string | null
          title: string
          why?: string
          area: string
          horizon: string
          start_date?: string
          target_date: string
          track_type: string
          start_value?: number | null
          target_value?: number | null
          current_value?: number | null
          unit?: string | null
          status?: string
          is_private?: boolean
          pinned?: boolean
          checkin_every_days?: number
          last_checkin_on?: string | null
          completed_at?: string | null
          extended_at?: string | null
          phase_id?: string | null
          stream_id?: string | null
          level?: string | null
          weight?: number
          next_step?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          owner_id?: string
          parent_id?: string | null
          title?: string
          why?: string
          area?: string
          horizon?: string
          start_date?: string
          target_date?: string
          track_type?: string
          start_value?: number | null
          target_value?: number | null
          current_value?: number | null
          unit?: string | null
          status?: string
          is_private?: boolean
          pinned?: boolean
          checkin_every_days?: number
          last_checkin_on?: string | null
          completed_at?: string | null
          extended_at?: string | null
          phase_id?: string | null
          stream_id?: string | null
          level?: string | null
          weight?: number
          next_step?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "goals_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "goals"
            referencedColumns: ["id"]
          },
        ]
      }
      money_budgets: {
        Row: {
          id: string
          owner_id: string
          category: string
          monthly_limit: number
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          owner_id: string
          category: string
          monthly_limit: number
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          owner_id?: string
          category?: string
          monthly_limit?: number
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      money_transactions: {
        Row: {
          id: string
          owner_id: string
          txn_date: string
          amount: number
          is_income: boolean
          category: string
          title: string
          note: string
          account: string
          currency: string
          source: string
          external_key: string | null
          created_at: string
        }
        Insert: {
          id?: string
          owner_id: string
          txn_date: string
          amount: number
          is_income?: boolean
          category?: string
          title?: string
          note?: string
          account?: string
          currency?: string
          source?: string
          external_key?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          owner_id?: string
          txn_date?: string
          amount?: number
          is_income?: boolean
          category?: string
          title?: string
          note?: string
          account?: string
          currency?: string
          source?: string
          external_key?: string | null
          created_at?: string
        }
        Relationships: []
      }
      journal_entries: {
        Row: {
          id: string
          owner_id: string
          entry_date: string
          title: string
          body: string
          mood: string | null
          kind: string
          author: string
          is_private: boolean
          hide_from_coach: boolean
          goal_id: string | null
          on_track: number | null
          value: number | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          owner_id: string
          entry_date?: string
          title?: string
          body: string
          mood?: string | null
          kind?: string
          author?: string
          is_private?: boolean
          hide_from_coach?: boolean
          goal_id?: string | null
          on_track?: number | null
          value?: number | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          owner_id?: string
          entry_date?: string
          title?: string
          body?: string
          mood?: string | null
          kind?: string
          author?: string
          is_private?: boolean
          hide_from_coach?: boolean
          goal_id?: string | null
          on_track?: number | null
          value?: number | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "journal_entries_goal_id_fkey"
            columns: ["goal_id"]
            isOneToOne: false
            referencedRelation: "goals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "journal_entries_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      mcp_tokens: {
        Row: {
          id: string
          owner_id: string
          name: string
          token_hash: string
          token_prefix: string
          scopes: string[]
          last_used_at: string | null
          revoked_at: string | null
          created_at: string
        }
        Insert: {
          id?: string
          owner_id: string
          name: string
          token_hash: string
          token_prefix: string
          scopes?: string[]
          last_used_at?: string | null
          revoked_at?: string | null
          created_at?: string
        }
        Update: {
          revoked_at?: string | null
        }
        Relationships: []
      }
      note_pages: {
        Row: {
          id: string
          owner_id: string
          parent_id: string | null
          title: string
          icon: string | null
          kind: string
          body: string
          enhanced_body: string | null
          transcript: string | null
          meeting_date: string | null
          attendees: string | null
          position: number
          archived_at: string | null
          is_archived: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          owner_id: string
          parent_id?: string | null
          title?: string
          icon?: string | null
          kind?: string
          body?: string
          enhanced_body?: string | null
          transcript?: string | null
          meeting_date?: string | null
          attendees?: string | null
          position?: number
          archived_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          owner_id?: string
          parent_id?: string | null
          title?: string
          icon?: string | null
          kind?: string
          body?: string
          enhanced_body?: string | null
          transcript?: string | null
          meeting_date?: string | null
          attendees?: string | null
          position?: number
          archived_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "note_pages_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "note_pages_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "note_pages"
            referencedColumns: ["id"]
          },
        ]
      }
      todo_sections: {
        Row: {
          id: string
          owner_id: string
          parent_id: string | null
          name: string
          position: number
          is_collapsed: boolean
          source_page_id: string | null
          archived_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          owner_id: string
          parent_id?: string | null
          name: string
          position?: number
          is_collapsed?: boolean
          source_page_id?: string | null
          archived_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          owner_id?: string
          parent_id?: string | null
          name?: string
          position?: number
          is_collapsed?: boolean
          source_page_id?: string | null
          archived_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "todo_sections_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "todo_sections_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "todo_sections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "todo_sections_source_page_id_fkey"
            columns: ["source_page_id"]
            isOneToOne: false
            referencedRelation: "note_pages"
            referencedColumns: ["id"]
          },
        ]
      }
      todo_tasks: {
        Row: {
          id: string
          owner_id: string
          section_id: string
          title: string
          description: string | null
          is_completed: boolean
          completed_at: string | null
          position: number
          source_page_id: string | null
          due_date: string | null
          goal_id: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          owner_id: string
          section_id: string
          title: string
          description?: string | null
          is_completed?: boolean
          completed_at?: string | null
          position?: number
          source_page_id?: string | null
          due_date?: string | null
          goal_id?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          owner_id?: string
          section_id?: string
          title?: string
          description?: string | null
          is_completed?: boolean
          completed_at?: string | null
          position?: number
          source_page_id?: string | null
          due_date?: string | null
          goal_id?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "todo_tasks_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "todo_tasks_section_id_fkey"
            columns: ["section_id"]
            isOneToOne: false
            referencedRelation: "todo_sections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "todo_tasks_goal_id_fkey"
            columns: ["goal_id"]
            isOneToOne: false
            referencedRelation: "goals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "todo_tasks_source_page_id_fkey"
            columns: ["source_page_id"]
            isOneToOne: false
            referencedRelation: "note_pages"
            referencedColumns: ["id"]
          },
        ]
      }
      xp_events: {
        Row: {
          id: string
          owner_id: string
          amount: number
          reason: string
          dedupe_key: string
          earned_on: string
          created_at: string
        }
        Insert: {
          id?: string
          owner_id: string
          amount: number
          reason: string
          dedupe_key: string
          earned_on?: string
          created_at?: string
        }
        Update: {
          id?: string
          owner_id?: string
          amount?: number
          reason?: string
          dedupe_key?: string
          earned_on?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "xp_events_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      xp_wagers: {
        Row: {
          id: string
          owner_id: string
          week_start: string
          stake: number
          status: string
          created_at: string
          resolved_at: string | null
        }
        Insert: {
          id?: string
          owner_id: string
          week_start: string
          stake: number
          status?: string
          created_at?: string
          resolved_at?: string | null
        }
        Update: {
          id?: string
          owner_id?: string
          week_start?: string
          stake?: number
          status?: string
          created_at?: string
          resolved_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "xp_wagers_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      user_achievements: {
        Row: {
          id: string
          owner_id: string
          achievement_id: string
          unlocked_at: string
        }
        Insert: {
          id?: string
          owner_id: string
          achievement_id: string
          unlocked_at?: string
        }
        Update: {
          id?: string
          owner_id?: string
          achievement_id?: string
          unlocked_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_achievements_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      time_entries: {
        Row: {
          created_at: string
          daily_log_id: string
          duration_hours: number
          energy_during: number | null
          id: string
          is_private: boolean
          notes: string | null
          owner_id: string
          start_time: string | null
          task_id: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          daily_log_id: string
          duration_hours: number
          energy_during?: number | null
          id?: string
          is_private?: boolean
          notes?: string | null
          owner_id: string
          start_time?: string | null
          task_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          daily_log_id?: string
          duration_hours?: number
          energy_during?: number | null
          id?: string
          is_private?: boolean
          notes?: string | null
          owner_id?: string
          start_time?: string | null
          task_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "time_entries_daily_log_id_fkey"
            columns: ["daily_log_id"]
            isOneToOne: false
            referencedRelation: "daily_logs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_entries_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_entries_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      users: {
        Row: {
          avatar_url: string | null
          created_at: string
          email: string
          full_name: string | null
          id: string
          updated_at: string
          ai_persona: "drill_sergeant" | "nurturer" | "nietzsche" | "rational"
          week_start_day: number
          todo_auto_archive: boolean
          coach_reads_journal: boolean
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email: string
          full_name?: string | null
          id: string
          updated_at?: string
          ai_persona?: "drill_sergeant" | "nurturer" | "nietzsche" | "rational"
          week_start_day?: number
          todo_auto_archive?: boolean
          coach_reads_journal?: boolean
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string
          full_name?: string | null
          id?: string
          updated_at?: string
          ai_persona?: "drill_sergeant" | "nurturer" | "nietzsche" | "rational"
          week_start_day?: number
          todo_auto_archive?: boolean
          coach_reads_journal?: boolean
        }
        Relationships: []
      }
      ai_conversations: {
        Row: {
          id: string
          user_id: string
          title: string
          last_message_at: string
          archived_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          title?: string
          last_message_at?: string
          archived_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          title?: string
          last_message_at?: string
          archived_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      ai_messages: {
        Row: {
          id: string
          conversation_id: string
          role: string
          content: string
          is_summary: boolean
          tool_calls: Json | null
          created_at: string
        }
        Insert: {
          id?: string
          conversation_id: string
          role: string
          content: string
          is_summary?: boolean
          tool_calls?: Json | null
          created_at?: string
        }
        Update: {
          id?: string
          conversation_id?: string
          role?: string
          content?: string
          is_summary?: boolean
          tool_calls?: Json | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "ai_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      health_profiles: {
        Row: {
          id: string
          owner_id: string
          height_cm: number | null
          sex: "male" | "female" | "other" | null
          birth_date: string | null
          goal_type: "cut" | "bulk" | "recomp" | "maintain"
          target_weight_kg: number | null
          daily_water_ml_goal: number
          daily_kcal_goal: number | null
          daily_protein_g_goal: number | null
          weekly_workout_goal: number
          weight_unit: "kg" | "lb"
          volume_unit: "ml" | "oz"
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          owner_id: string
          height_cm?: number | null
          sex?: "male" | "female" | "other" | null
          birth_date?: string | null
          goal_type?: "cut" | "bulk" | "recomp" | "maintain"
          target_weight_kg?: number | null
          daily_water_ml_goal?: number
          daily_kcal_goal?: number | null
          daily_protein_g_goal?: number | null
          weekly_workout_goal?: number
          weight_unit?: "kg" | "lb"
          volume_unit?: "ml" | "oz"
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          owner_id?: string
          height_cm?: number | null
          sex?: "male" | "female" | "other" | null
          birth_date?: string | null
          goal_type?: "cut" | "bulk" | "recomp" | "maintain"
          target_weight_kg?: number | null
          daily_water_ml_goal?: number
          daily_kcal_goal?: number | null
          daily_protein_g_goal?: number | null
          weekly_workout_goal?: number
          weight_unit?: "kg" | "lb"
          volume_unit?: "ml" | "oz"
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "health_profiles_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: true
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      exercises: {
        Row: {
          id: string
          owner_id: string | null
          name: string
          muscle_group: string
          equipment: string
          kind: string
          is_archived: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          owner_id?: string | null
          name: string
          muscle_group?: string
          equipment?: string
          kind?: string
          is_archived?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          owner_id?: string | null
          name?: string
          muscle_group?: string
          equipment?: string
          kind?: string
          is_archived?: boolean
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "exercises_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      workouts: {
        Row: {
          id: string
          owner_id: string
          daily_log_id: string | null
          log_date: string
          name: string | null
          started_at: string | null
          ended_at: string | null
          rpe: number | null
          notes: string | null
          activity: string | null
          duration_min: number | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          owner_id: string
          daily_log_id?: string | null
          log_date: string
          name?: string | null
          started_at?: string | null
          ended_at?: string | null
          rpe?: number | null
          notes?: string | null
          activity?: string | null
          duration_min?: number | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          owner_id?: string
          daily_log_id?: string | null
          log_date?: string
          name?: string | null
          started_at?: string | null
          ended_at?: string | null
          rpe?: number | null
          notes?: string | null
          activity?: string | null
          duration_min?: number | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "workouts_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workouts_daily_log_id_fkey"
            columns: ["daily_log_id"]
            isOneToOne: false
            referencedRelation: "daily_logs"
            referencedColumns: ["id"]
          },
        ]
      }
      workout_sets: {
        Row: {
          id: string
          owner_id: string
          workout_id: string
          exercise_id: string
          position: number
          weight_kg: number | null
          reps: number | null
          distance_m: number | null
          duration_sec: number | null
          is_warmup: boolean
          rpe: number | null
          notes: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          owner_id: string
          workout_id: string
          exercise_id: string
          position?: number
          weight_kg?: number | null
          reps?: number | null
          distance_m?: number | null
          duration_sec?: number | null
          is_warmup?: boolean
          rpe?: number | null
          notes?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          owner_id?: string
          workout_id?: string
          exercise_id?: string
          position?: number
          weight_kg?: number | null
          reps?: number | null
          distance_m?: number | null
          duration_sec?: number | null
          is_warmup?: boolean
          rpe?: number | null
          notes?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "workout_sets_workout_id_fkey"
            columns: ["workout_id"]
            isOneToOne: false
            referencedRelation: "workouts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workout_sets_exercise_id_fkey"
            columns: ["exercise_id"]
            isOneToOne: false
            referencedRelation: "exercises"
            referencedColumns: ["id"]
          },
        ]
      }
      body_metrics: {
        Row: {
          id: string
          owner_id: string
          measured_on: string
          weight_kg: number | null
          body_fat_pct: number | null
          muscle_mass_kg: number | null
          water_pct: number | null
          bone_mass_kg: number | null
          visceral_fat: number | null
          bmi: number | null
          bmr: number | null
          protein_pct: number | null
          subcutaneous_fat_pct: number | null
          skeletal_muscle_pct: number | null
          metabolic_age: number | null
          waist_cm: number | null
          chest_cm: number | null
          arm_cm: number | null
          thigh_cm: number | null
          hip_cm: number | null
          neck_cm: number | null
          notes: string | null
          source: "manual" | "import"
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          owner_id: string
          measured_on: string
          weight_kg?: number | null
          body_fat_pct?: number | null
          muscle_mass_kg?: number | null
          water_pct?: number | null
          bone_mass_kg?: number | null
          visceral_fat?: number | null
          bmi?: number | null
          bmr?: number | null
          protein_pct?: number | null
          subcutaneous_fat_pct?: number | null
          skeletal_muscle_pct?: number | null
          metabolic_age?: number | null
          waist_cm?: number | null
          chest_cm?: number | null
          arm_cm?: number | null
          thigh_cm?: number | null
          hip_cm?: number | null
          neck_cm?: number | null
          notes?: string | null
          source?: "manual" | "import"
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          owner_id?: string
          measured_on?: string
          weight_kg?: number | null
          body_fat_pct?: number | null
          muscle_mass_kg?: number | null
          water_pct?: number | null
          bone_mass_kg?: number | null
          visceral_fat?: number | null
          bmi?: number | null
          bmr?: number | null
          protein_pct?: number | null
          subcutaneous_fat_pct?: number | null
          skeletal_muscle_pct?: number | null
          metabolic_age?: number | null
          waist_cm?: number | null
          chest_cm?: number | null
          arm_cm?: number | null
          thigh_cm?: number | null
          hip_cm?: number | null
          neck_cm?: number | null
          notes?: string | null
          source?: "manual" | "import"
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "body_metrics_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      kiss_ledger: {
        Row: {
          id: string
          recipient_id: string
          kind: string
          amount: number
          note: string
          dedupe_key: string | null
          created_at: string
        }
        Insert: {
          id?: string
          recipient_id: string
          kind: string
          amount: number
          note: string
          dedupe_key?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          recipient_id?: string
          kind?: string
          amount?: number
          note?: string
          dedupe_key?: string | null
          created_at?: string
        }
        Relationships: []
      }
      birthday_wishes: {
        Row: {
          id: string
          recipient_id: string
          slot: number
          wish: string | null
          used_at: string | null
          expires_at: string
          created_at: string
        }
        Insert: {
          id?: string
          recipient_id: string
          slot: number
          wish?: string | null
          used_at?: string | null
          expires_at: string
          created_at?: string
        }
        Update: {
          id?: string
          recipient_id?: string
          slot?: number
          wish?: string | null
          used_at?: string | null
          expires_at?: string
          created_at?: string
        }
        Relationships: []
      }
      daily_vitals: {
        Row: {
          id: string
          owner_id: string
          log_date: string
          steps: number | null
          resting_hr: number | null
          avg_hr: number | null
          max_hr: number | null
          sleep_minutes: number | null
          spo2_pct: number | null
          active_kcal: number | null
          distance_km: number | null
          stress: number | null
          notes: string | null
          source: "manual" | "mcp" | "import"
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          owner_id: string
          log_date: string
          steps?: number | null
          resting_hr?: number | null
          avg_hr?: number | null
          max_hr?: number | null
          sleep_minutes?: number | null
          spo2_pct?: number | null
          active_kcal?: number | null
          distance_km?: number | null
          stress?: number | null
          notes?: string | null
          source?: "manual" | "mcp" | "import"
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          owner_id?: string
          log_date?: string
          steps?: number | null
          resting_hr?: number | null
          avg_hr?: number | null
          max_hr?: number | null
          sleep_minutes?: number | null
          spo2_pct?: number | null
          active_kcal?: number | null
          distance_km?: number | null
          stress?: number | null
          notes?: string | null
          source?: "manual" | "mcp" | "import"
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      water_logs: {
        Row: {
          id: string
          owner_id: string
          log_date: string
          amount_ml: number
          logged_at: string
          created_at: string
        }
        Insert: {
          id?: string
          owner_id: string
          log_date: string
          amount_ml: number
          logged_at?: string
          created_at?: string
        }
        Update: {
          id?: string
          owner_id?: string
          log_date?: string
          amount_ml?: number
          logged_at?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "water_logs_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      foods: {
        Row: {
          id: string
          owner_id: string
          name: string
          brand: string | null
          serving_qty: number
          serving_unit: string
          kcal: number
          protein_g: number
          carbs_g: number
          fat_g: number
          fiber_g: number
          is_favorite: boolean
          source: "manual" | "ai" | "import"
          times_used: number
          last_used_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          owner_id: string
          name: string
          brand?: string | null
          serving_qty?: number
          serving_unit?: string
          kcal?: number
          protein_g?: number
          carbs_g?: number
          fat_g?: number
          fiber_g?: number
          is_favorite?: boolean
          source?: "manual" | "ai" | "import"
          times_used?: number
          last_used_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          owner_id?: string
          name?: string
          brand?: string | null
          serving_qty?: number
          serving_unit?: string
          kcal?: number
          protein_g?: number
          carbs_g?: number
          fat_g?: number
          fiber_g?: number
          is_favorite?: boolean
          source?: "manual" | "ai" | "import"
          times_used?: number
          last_used_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "foods_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      meals: {
        Row: {
          id: string
          owner_id: string
          log_date: string | null
          meal_type: "breakfast" | "lunch" | "dinner" | "snack"
          eaten_at: string | null
          raw_text: string | null
          is_template: boolean
          template_name: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          owner_id: string
          log_date?: string | null
          meal_type?: "breakfast" | "lunch" | "dinner" | "snack"
          eaten_at?: string | null
          raw_text?: string | null
          is_template?: boolean
          template_name?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          owner_id?: string
          log_date?: string | null
          meal_type?: "breakfast" | "lunch" | "dinner" | "snack"
          eaten_at?: string | null
          raw_text?: string | null
          is_template?: boolean
          template_name?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "meals_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      meal_items: {
        Row: {
          id: string
          owner_id: string
          meal_id: string
          food_id: string | null
          position: number
          name: string
          qty: number
          unit: string
          kcal: number
          protein_g: number
          carbs_g: number
          fat_g: number
          fiber_g: number
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          owner_id: string
          meal_id: string
          food_id?: string | null
          position?: number
          name: string
          qty?: number
          unit?: string
          kcal?: number
          protein_g?: number
          carbs_g?: number
          fat_g?: number
          fiber_g?: number
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          owner_id?: string
          meal_id?: string
          food_id?: string | null
          position?: number
          name?: string
          qty?: number
          unit?: string
          kcal?: number
          protein_g?: number
          carbs_g?: number
          fat_g?: number
          fiber_g?: number
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "meal_items_meal_id_fkey"
            columns: ["meal_id"]
            isOneToOne: false
            referencedRelation: "meals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meal_items_food_id_fkey"
            columns: ["food_id"]
            isOneToOne: false
            referencedRelation: "foods"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      can_view_owner: { Args: { target_owner: string }; Returns: boolean }
      is_reviewer_of: { Args: { target_owner: string }; Returns: boolean }
      total_xp: { Args: Record<string, never>; Returns: number }
      gamification_stats: { Args: Record<string, never>; Returns: Json }
      day_is_tracked: { Args: { d: string }; Returns: boolean }
      kiss_bank_state: { Args: Record<string, never>; Returns: Json }
      mcp_token_owner: {
        Args: { p_token_hash: string }
        Returns: { token_id: string; owner_id: string; scopes: string[] }[]
      }
      kiss_claim: { Args: Record<string, never>; Returns: Json }
      kiss_use_wish: { Args: { p_slot: number; p_text: string }; Returns: Json }
      craft_set_tick: {
        Args: { p_task_id: string; p_item: string; p_value: boolean }
        Returns: Database["public"]["Tables"]["craft_runs"]["Row"]
      }
    }
    Enums: {
      comment_target_type: "daily_log" | "sprint" | "goal" | "journal_entry"
      evening_mood:
        | "accomplished"
        | "okay"
        | "exhausted"
        | "frustrated"
        | "proud"
      invite_status: "pending" | "accepted" | "revoked" | "expired"
      invite_type: "reviewer" | "owner"
      morning_mood:
        | "energised"
        | "neutral"
        | "tired"
        | "stressed"
        | "pumped"
        | "calm"
        | "content"
        | "focused"
        | "hopeful"
        | "anxious"
        | "low"
        | "irritable"
      priority_status: "pending" | "done" | "partial" | "missed"
      task_category:
        | "strong_signal"
        | "weak_signal"
        | "strong_noise"
        | "weak_noise"
        | "personal"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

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
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      comment_target_type: ["daily_log", "sprint", "goal", "journal_entry"],
      evening_mood: [
        "accomplished",
        "okay",
        "exhausted",
        "frustrated",
        "proud",
      ],
      invite_status: ["pending", "accepted", "revoked", "expired"],
      invite_type: ["reviewer", "owner"],
      morning_mood: [
        "energised",
        "neutral",
        "tired",
        "stressed",
        "pumped",
        "calm",
        "content",
        "focused",
        "hopeful",
        "anxious",
        "low",
        "irritable",
      ],
      priority_status: ["pending", "done", "partial", "missed"],
      task_category: [
        "strong_signal",
        "weak_signal",
        "strong_noise",
        "weak_noise",
        "personal",
      ],
    },
  },
} as const
