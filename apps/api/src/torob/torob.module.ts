import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module.js";
import { DataModule } from "../prisma/prisma.module.js";
import { TorobController } from "./torob.controller.js";

/**
 * The operator's Torob screen.
 *
 * DataModule is here for the audit client the two mutating routes write through; the token itself
 * comes from the globally exported ConfigService. ConfigModule is not re-imported for the reason
 * `config.module.ts` gives.
 */
@Module({
  imports: [AuthModule, DataModule],
  controllers: [TorobController],
})
export class TorobModule {}
