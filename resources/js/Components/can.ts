import { usePage } from '@inertiajs/react';
import type { SharedProps } from '../types';

/**
 * `const can = useCan(); can('sales.create')`
 * For hiding UI only — the server enforces every permission.
 */
export function useCan() {
    const permissions = usePage<SharedProps>().props.auth?.permissions ?? [];
    return (permission: string) => permissions.includes(permission);
}
