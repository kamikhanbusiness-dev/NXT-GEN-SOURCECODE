import { Badge } from '@/components/ui/badge';
import { titleCase } from '@/lib/utils';
import { ResourcePage } from '../../components/resource/ResourcePage';
import { opts, when, bool } from '../../components/resource/columns';

export const UsersPage = () => (
  <ResourcePage
    cfg={{
      title: 'Team & roles',
      description:
        'Worker < Viewer < Editor < Admin < Super admin. Admins and super admins run Sales (the owners). Workers only see the visits assigned to them. Roles are checked by the API and the database on every request.',
      path: '/admin/v1/users',
      unpaged: true,
      sortable: [],
      form: {
        noun: 'Team member',
        role: 'super_admin',
        createPath: '/admin/v1/users/invite',
        defaults: { role: 'editor' },
        mapRow: (r) => ({ ...r, role: r.roleKey }),
        fields: [
          {
            name: 'email',
            label: 'Email',
            type: 'text',
            email: true,
            required: true,
            only: 'create',
            hint: 'They receive an email invite to set a password',
          },
          { name: 'fullName', label: 'Full name', type: 'text', required: true, max: 120 },
          {
            name: 'role',
            label: 'Role',
            type: 'select',
            required: true,
            options: opts(['worker', 'viewer', 'editor', 'admin', 'super_admin']),
            hint: 'Worker: field engineer, sees only their own visits. Admin: owner, runs Sales.',
          },
          {
            name: 'isActive',
            label: 'Active',
            type: 'switch',
            only: 'edit',
            hint: 'Deactivated users lose access immediately',
          },
        ],
      },
      columns: [
        {
          id: 'name',
          header: 'Name',
          cell: ({ row }) => (
            <div>
              <p className="font-medium">{row.original.fullName}</p>
              <p className="text-xs text-muted-foreground">{row.original.email}</p>
            </div>
          ),
        },
        { id: 'role', header: 'Role', cell: ({ row }) => <Badge tone="info">{titleCase(row.original.roleKey)}</Badge> },
        bool('isActive', 'Status', 'Active', 'Disabled'),
        when('lastLoginAt', 'Last sign-in'),
      ],
    }}
  />
);
