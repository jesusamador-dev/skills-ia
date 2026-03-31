# BDD Testing Patterns (Cucumber)

## Feature File

```gherkin
# language: es
# test/bdd/features/domain/{feature}.feature

Característica: Validación de combinación método y forma de pago
  Como sistema de facturación
  Quiero validar las combinaciones de MetodoPago y FormaPago
  Para cumplir con las reglas CFDI40104 y CFDI40105

  Antecedentes:
    Dado que tengo un validador IncomeInvoiceValidator
    Y que tengo datos de factura válidos

  Escenario: PUE con forma de pago válida
    Cuando establezco el método de pago a "PUE"
    Y establezco la forma de pago a "01"
    Y valido la factura
    Entonces la validación debe ser exitosa

  Escenario: PPD debe usar forma de pago 99
    Cuando establezco el método de pago a "PPD"
    Y establezco la forma de pago a "01"
    Y valido la factura
    Entonces debe lanzar un error con código "CFDI40105"

  Esquema del escenario: Formas de pago válidas para PUE
    Cuando establezco el método de pago a "PUE"
    Y establezco la forma de pago a "<formaPago>"
    Y valido la factura
    Entonces la validación debe ser exitosa

    Ejemplos:
      | formaPago |
      | 01        |
      | 02        |
      | 03        |
      | 04        |
```

## Step Definitions

```typescript
// test/bdd/steps/domain/{feature}.steps.ts

import {Given, When, Then} from '@cucumber/cucumber';
import {InvoicingWorld} from '../support/world';
import assert from 'assert';
import {ValidatorFactory} from '../support/factories/validator.factory';
import {InvoiceDataBuilder} from '../support/builders/invoice-data.builder';

Given('que tengo un validador IncomeInvoiceValidator', function (this: InvoicingWorld) {
  this.validator = ValidatorFactory.createIncomeValidator();
});

Given('que tengo datos de factura válidos', function (this: InvoicingWorld) {
  this.invoiceData = new InvoiceDataBuilder().asEmisorPersonaFisica().build();
});

When('establezco el método de pago a {string}', function (this: InvoicingWorld, method: string) {
  this.invoiceData!.paymentMethod = method;
});

When('establezco la forma de pago a {string}', function (this: InvoicingWorld, form: string) {
  this.invoiceData!.paymentForm = form;
});

When('valido la factura', async function (this: InvoicingWorld) {
  await this.executeAndCatchError(() => {
    this.validator.validate(this.invoiceData!);
  });
});

Then('la validación debe ser exitosa', function (this: InvoicingWorld) {
  assert.strictEqual(
    this.lastError,
    undefined,
    `Expected no error but got: ${this.lastError?.message}`,
  );
});

Then('debe lanzar un error con código {string}', function (this: InvoicingWorld, code: string) {
  assert.ok(this.lastError, 'Expected an error but none was thrown');
  assert.strictEqual((this.lastError as any).code, code);
});
```

## World Context

```typescript
// test/bdd/support/world.ts

import {World} from '@cucumber/cucumber';

export class InvoicingWorld extends World {
  public testingModule?: TestingModule;
  public commandBus?: CommandBus;
  public invoiceData?: InvoiceData;
  public customerData?: CustomerData;
  public validator?: any;
  public lastError?: Error;
  public lastResult?: any;
  public mockSatCatalogGateway?: any;

  public reset(): void {
    this.invoiceData = undefined;
    this.customerData = undefined;
    this.validator = undefined;
    this.lastError = undefined;
    this.lastResult = undefined;
  }

  public async executeAndCatchError(fn: () => void | Promise<void>): Promise<void> {
    try {
      await fn();
      this.lastError = undefined;
    } catch (error) {
      this.lastError = error as Error;
    }
  }
}
```

## Builder Pattern

```typescript
// test/bdd/support/builders/invoice-data.builder.ts

export class InvoiceDataBuilder {
  private data: Partial<InvoiceData> = {
    currency: 'MXN',
    exchangeRate: 1,
    paymentMethod: 'PUE',
    paymentForm: '01',
    usoCfdi: 'G03',
    expeditionZipCode: '06600',
    issuerRfc: 'EKU9003173C9',
    issuerFiscalRegime: '601',
    receiverRfc: 'XAXX010101000',
    receiverFiscalRegime: '616',
    subtotal: 1000,
    total: 1160,
  };

  withCurrency(currency: string): this {
    this.data.currency = currency;
    return this;
  }

  withExchangeRate(rate: number): this {
    this.data.exchangeRate = rate;
    return this;
  }

  asEmisorPersonaFisica(): this {
    this.data.issuerRfc = 'CACX7605101P8';
    this.data.issuerFiscalRegime = '612';
    return this;
  }

  asEmisorResico(): this {
    this.data.issuerRfc = 'CACX7605101P8';
    this.data.issuerFiscalRegime = '626';
    return this;
  }

  asPublicoGeneral(): this {
    this.data.receiverRfc = 'XAXX010101000';
    this.data.receiverFiscalRegime = '616';
    this.data.usoCfdi = 'S01';
    return this;
  }

  build(): InvoiceData {
    return {...this.data} as InvoiceData;
  }
}
```

## Mock SAT Catalog Gateway

```typescript
// test/bdd/support/mocks/sat-catalog-gateway.mock.ts

export function createMockSatCatalogGateway(): SatCatalogGateway {
  return {
    exists: jest.fn().mockReturnValue(true),
    getCurrencyDecimals: jest.fn().mockReturnValue(2),
    isValidUsoCfdi: jest.fn().mockImplementation((usoCfdi, regime) => {
      const valid: Record<string, string[]> = {
        '601': ['G01', 'G02', 'G03', 'I01', 'I02', 'I03', 'I04', 'I05', 'I06', 'I07', 'I08'],
        '612': ['G01', 'G03'],
        '616': ['S01'],
        '626': ['G01', 'G03'],
      };
      return valid[regime]?.includes(usoCfdi) ?? false;
    }),
    getProductDescription: jest.fn().mockReturnValue('Producto genérico'),
  };
}
```

## Cucumber Configuration

```javascript
// cucumber.js
module.exports = {
  default: {
    requireModule: ['ts-node/register', 'tsconfig-paths/register'],
    require: ['test/bdd/support/**/*.ts', 'test/bdd/steps/**/*.ts'],
    format: ['html:reports/cucumber.html', 'json:reports/cucumber.json'],
    paths: ['test/bdd/features/**/*.feature'],
  },
};
```

## Running BDD Tests

```bash
pnpm test:bdd           # All BDD tests
pnpm test:bdd -- --tags @unit  # Only unit-tagged scenarios
```
