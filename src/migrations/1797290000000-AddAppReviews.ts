import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddAppReviews1797290000000 implements MigrationInterface {
  name = 'AddAppReviews1797290000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "app_reviews" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "user_id" uuid NOT NULL, "feature" character varying(50) NOT NULL, "rating" integer NOT NULL, "content" text NOT NULL, "sentiment" character varying(20) NOT NULL DEFAULT 'netral', "confidence" double precision NOT NULL DEFAULT '0', "scores" jsonb NOT NULL DEFAULT '{}'::jsonb, "needs_attention" boolean NOT NULL DEFAULT false, "model_used" character varying(120) NOT NULL DEFAULT 'fallback', "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_app_reviews_id" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(`CREATE INDEX "IDX_app_reviews_user_id" ON "app_reviews" ("user_id")`);
    await queryRunner.query(`CREATE INDEX "IDX_app_reviews_sentiment" ON "app_reviews" ("sentiment")`);
    await queryRunner.query(
      `CREATE INDEX "IDX_app_reviews_needs_attention" ON "app_reviews" ("needs_attention")`,
    );
    await queryRunner.query(
      `ALTER TABLE "app_reviews" ADD CONSTRAINT "FK_app_reviews_user_id" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "app_reviews" DROP CONSTRAINT "FK_app_reviews_user_id"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_app_reviews_needs_attention"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_app_reviews_sentiment"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_app_reviews_user_id"`);
    await queryRunner.query(`DROP TABLE "app_reviews"`);
  }
}
