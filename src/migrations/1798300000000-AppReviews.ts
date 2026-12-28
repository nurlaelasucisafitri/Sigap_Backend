import { MigrationInterface, QueryRunner } from 'typeorm';

export class AppReviews1798300000000 implements MigrationInterface {
  name = 'AppReviews1798300000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TABLE "app_reviews" (
      "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
      "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
      "feature" character varying(100) NOT NULL,
      "rating" integer NOT NULL,
      "content" text NOT NULL,
      "sentiment" character varying(10) NOT NULL,
      "confidence" double precision NOT NULL DEFAULT 0,
      "scores" jsonb NOT NULL DEFAULT '{}',
      "model_used" character varying(150) NOT NULL,
      "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
      CONSTRAINT "PK_app_reviews" PRIMARY KEY ("id"))`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "app_reviews"`);
  }
}
