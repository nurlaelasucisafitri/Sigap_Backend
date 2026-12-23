import { Global, Module } from '@nestjs/common';
import { CaslAbilityFactory } from './casl-ability.factory.js';

/**
 * Module CASL. Bersifat @Global agar PermissionsGuard dan service di semua module
 * dapat memakai `CaslAbilityFactory` tanpa mengimpor module ini berulang kali.
 */
@Global()
@Module({
  providers: [CaslAbilityFactory],
  exports: [CaslAbilityFactory],
})
export class CaslModule {}
