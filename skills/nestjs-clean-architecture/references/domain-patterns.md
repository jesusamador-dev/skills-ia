# Domain Patterns Reference

## Value Object

```typescript
import {ValueObject} from '@/shared/domain/value-objects/base.value-object';

interface MappingConfidenceProperties {
  value: Decimal;
}

export class MappingConfidence extends ValueObject<MappingConfidenceProperties> {
  static readonly HIGH_THRESHOLD = new Decimal('0.85');
  static readonly MEDIUM_THRESHOLD = new Decimal('0.65');

  private constructor(props: MappingConfidenceProperties) {
    super(props);
  }

  static create(value: number | string | Decimal): MappingConfidence {
    const decimal = new Decimal(value);
    if (decimal.lessThan(0) || decimal.greaterThan(1)) {
      throw new InvalidArgument('Confidence must be between 0 and 1');
    }
    return new MappingConfidence({value: decimal});
  }

  static fromPrimitives(value: number | string): MappingConfidence {
    return new MappingConfidence({value: new Decimal(value)});
  }

  static zero(): MappingConfidence {
    return new MappingConfidence({value: new Decimal(0)});
  }

  get value(): Decimal {
    return this.props.value;
  }
  toNumber(): number {
    return this.props.value.toNumber();
  }
  isHigh(): boolean {
    return this.props.value.greaterThanOrEqualTo(MappingConfidence.HIGH_THRESHOLD);
  }
  isMedium(): boolean {
    return (
      this.props.value.greaterThanOrEqualTo(MappingConfidence.MEDIUM_THRESHOLD) &&
      this.props.value.lessThan(MappingConfidence.HIGH_THRESHOLD)
    );
  }
  isLow(): boolean {
    return this.props.value.lessThan(MappingConfidence.MEDIUM_THRESHOLD);
  }
}
```

## Domain Error

```typescript
import {DomainError} from '@/shared/domain/errors/base.error';
import {HttpStatus} from '@nestjs/common';

export class ClassificationError extends DomainError {
  readonly code = 'CLASSIFICATION_ERROR';

  constructor(message: string) {
    super({message});
  }

  static productNotFound(id: string): ClassificationError {
    return new ClassificationError(`ProductMapping with id ${id} not found`);
  }

  static noCandidatesFound(productName: string): ClassificationError {
    return new ClassificationError(`No SAT catalog candidates found for product: ${productName}`);
  }

  static alreadyClassified(id: string): ClassificationError {
    return new ClassificationError(`ProductMapping ${id} is already classified`);
  }
}
```

For errors with SAT validation codes:

```typescript
export class PaymentMethodCombinationError extends DomainError {
  static readonly code = 'CFDI40105';

  constructor(paymentMethod: string, paymentForm: string, reason?: string) {
    const message = `CFDI40105 - La combinación de MetodoPago '${paymentMethod}' y FormaPago '${paymentForm}' no es válida`;
    const context = {field: 'MetodoPago/FormaPago', paymentMethod, paymentForm, reason};
    super({message, context, httpStatus: HttpStatus.BAD_REQUEST});
  }
}
```

## Domain Service

```typescript
// Stateless service coordinating multiple domain objects
// Lives in domain/ — NO framework imports

export class FolioAllocationService {
  allocateNext(sequence: DocumentSequence, branch: Branch): Folio {
    const nextNumber = sequence.increment();
    return Folio.create({
      serie: sequence.serie,
      number: nextNumber,
      branchId: branch.id,
    });
  }
}
```

## Gateway Port

```typescript
export interface StampingGateway {
  stamp(xml: string, certificate: CsdCertificate): Promise<StampResult>;
  cancel(uuid: string, certificate: CsdCertificate, reason: CancelReason): Promise<CancelResult>;
  getStatus(uuid: string): Promise<StampStatus>;
}

export const STAMPING_GATEWAY = Symbol('STAMPING_GATEWAY');
```
