import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { FormInput } from 'lucide-react';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { PageHeader } from '@/components/common/PageHeader';
import { call, client } from '@/lib/api';

// ---------------------------------------------------------------- list
export function FormsListPage() {
  const q = useQuery({ queryKey: ['forms'], queryFn: () => call(() => client.GET('/admin/v1/forms')) });
  return (
    <>
      <PageHeader
        title="Quote form designer"
        description="Build the quote form shown on the website. Each publish creates a new version; old submissions keep theirs."
      />
      {q.isPending ? (
        <Skeleton className="h-40" />
      ) : q.error ? (
        <Card>
          <ErrorState error={q.error} onRetry={() => q.refetch()} />
        </Card>
      ) : q.data!.length === 0 ? (
        <Card>
          <EmptyState icon={FormInput} title="No forms yet" />
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {q.data!.map((f) => (
            <Link key={f.id} to={`/forms/${f.id}`} className="rounded-xl focus-visible:outline-2">
              <Card className="h-full transition-colors hover:border-ring">
                <CardHeader>
                  <CardTitle>{f.name}</CardTitle>
                  <CardDescription>
                    key: <code>{f.key}</code> · {f.fieldCount} fields ·{' '}
                    {f.latestVersionNo ? `v${f.latestVersionNo} live` : 'not published'}
                  </CardDescription>
                </CardHeader>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
