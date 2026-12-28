import { MigrationInterface, QueryRunner } from 'typeorm';

export class UserProfileFields1798400000000 implements MigrationInterface {
  name = 'UserProfileFields1798400000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "users"
      ADD COLUMN IF NOT EXISTS "address" character varying(255),
      ADD COLUMN IF NOT EXISTS "birth_date" date,
      ADD COLUMN IF NOT EXISTS "gender" character varying(10)`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "address", DROP COLUMN "birth_date", DROP COLUMN "gender"`);
  }
}
