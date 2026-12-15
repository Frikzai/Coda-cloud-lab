resource "aws_s3_bucket" "site" {
  bucket_prefix = "${local.name}-site-"
  force_destroy = true

  tags = { Name = "${local.name}-site" }
}

resource "aws_s3_object" "site" {
  for_each = fileset("${path.module}/site", "**")

  bucket      = aws_s3_bucket.site.id
  key         = each.value
  source      = "${path.module}/site/${each.value}"
  source_hash = filemd5("${path.module}/site/${each.value}")
}
