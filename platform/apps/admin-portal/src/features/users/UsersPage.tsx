import { Badge } from '@/components/ui/badge';
import { ASSIGNABLE_ROLES, ROLE_LABEL, type AdminRole } from '@nxtgen/shared-types';
import { ResourcePage } from '../../components/resource/ResourcePage';
import { when, bool } from '../../components/resource/columns';

export const UsersPage = () => (
  <ResourcePage
    cfg={{
      title: 'Team & roles',
      description:
        'Two kinds of user. Owners run everything: sales, visits, the website and the team. Workers only see and complete the visits assigned to them. Checked by the API and the database on every request.',
      path: '/admin/v1/users',
      unpaged: true,
      sortable: [],
      form: {
        noun: 'Team member',
        role: 'super_admin',
        createPath: '/admin/v1/users/invite',
        defaults: { role: 'worker' },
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
            options: ASSIGNABLE_ROLES.map((r) => ({ value: r, label: ROLE_LABEL[r] })),
            hint: 'Worker: field engineer, sees only their own visits. Owner: full access.',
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
        {
          id: 'role',
          header: 'Role',
          cell: ({ row }) => (
            <Badge tone={row.original.roleKey === 'worker' ? 'neutral' : 'info'}>
              {ROLE_LABEL[row.original.roleKey as AdminRole] ?? row.original.roleKey}
            </Badge>
          ),
        },
        bool('isActive', 'Status', 'Active', 'Disabled'),
        when('lastLoginAt', 'Last sign-in'),
      ],
    }}
  />
);
