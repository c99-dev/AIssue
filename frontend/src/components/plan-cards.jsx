import { Check } from 'lucide-react';
import { PLANS } from '../constants/plans';
import { Badge } from './ui/badge';
import { Card } from './ui/card';

export default function PlanCards() {
  return (
    <div className="grid gap-6 md:grid-cols-2">
      {PLANS.map(({ name, price, description, features, isAvailable }) => (
        <Card key={name} className="p-6">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-lg font-semibold">{name}</h3>
            <Badge variant={isAvailable ? 'success' : 'secondary'}>
              {isAvailable ? '이용 가능' : '준비 중'}
            </Badge>
          </div>
          <p className="my-4 text-3xl font-bold">
            {price}
            <span className="text-base font-normal text-muted-foreground">
              /월
            </span>
          </p>
          <p className="mb-4 text-sm text-muted-foreground">{description}</p>
          <ul className="space-y-2 text-sm">
            {features.map((feature) => (
              <li key={feature} className="flex items-center gap-2">
                <Check className="h-4 w-4 shrink-0 text-green-600" />
                {feature}
              </li>
            ))}
          </ul>
        </Card>
      ))}
    </div>
  );
}
