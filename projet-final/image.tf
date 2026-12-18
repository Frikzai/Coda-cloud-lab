locals {
  site_dir   = "${path.module}/../tp02-terraform-socle/site"
  dockerfile = "${path.module}/../tp03-conteneurs/Dockerfile"
  image      = "${aws_ecr_repository.app.repository_url}:${local.image_tag}"

  image_tag = substr(sha1(join("", concat(
    [for f in sort(fileset(local.site_dir, "**")) : filesha1("${local.site_dir}/${f}")],
    [filesha1(local.dockerfile), var.student]
  ))), 0, 12)
}

# Rebuilt and pushed only when the site, the Dockerfile or the student changes
resource "terraform_data" "image" {
  input            = local.image
  triggers_replace = local.image

  provisioner "local-exec" {
    command = <<-EOT
      set -e
      aws ecr get-login-password --region ${var.region} | docker login --username AWS --password-stdin ${split("/", local.image)[0]}
      docker build --platform linux/amd64 --provenance=false --build-arg STUDENT=${var.student} --build-arg VERSION=${local.image_tag} -f ${local.dockerfile} -t ${local.image} ${local.site_dir}
      docker push ${local.image}
    EOT
  }
}
