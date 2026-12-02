export interface Business {
    name: string;
    phone: string | null;
    email: string | null;
    logo_url: string | null;
}

export interface AuthUser {
    id: number;
    name: string;
    email: string;
    mobile: string | null;
    role: string | null;
    is_super_admin: boolean;
    previous_login_at: string | null;
    previous_login_ip: string | null;
}

export interface SharedProps {
    auth: {
        user: AuthUser | null;
        /** Only for showing/hiding UI. The server checks every request. */
        permissions: string[];
    };
    business: Business | null;
    flash: {
        success: string | null;
        error: string | null;
        importProblems: { row: number; messages: string[] }[] | null;
    };
    errors: Record<string, string>;
    [key: string]: unknown;
}
