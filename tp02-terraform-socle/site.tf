locals {
  site_hash = sha1(join(",", [for f in fileset("${path.module}/site", "**") : filesha1("${path.module}/site/${f}")]))
}

resource "terraform_data" "site" {
  triggers_replace = [aws_instance.web.id, local.site_hash]

  connection {
    type        = "ssh"
    host        = aws_instance.web.public_ip
    user        = "ec2-user"
    private_key = file(pathexpand("~/.ssh/labsuser.pem"))
  }

  provisioner "file" {
    source      = "${path.module}/site"
    destination = "/tmp"
  }

  provisioner "remote-exec" {
    inline = [
      "set -e",
      "cloud-init status --wait > /dev/null || true",
      "sudo cp -r /tmp/site/. /usr/share/nginx/html/",
      "echo ${local.site_hash} | sudo tee /etc/codashop-version > /dev/null",
      "rm -rf /tmp/site",
    ]
  }
}
