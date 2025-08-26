# TODO: Configure AWS provider
# TODO: Set up remote state backend
# TODO: Define variables and locals
# TODO: Implement VPC and networking
# TODO: Set up EKS cluster
# TODO: Configure IAM roles and policies
# TODO: Set up security groups
# TODO: Configure ECR repositories
# TODO: Set up S3 buckets for storage

terraform {
  required_version = ">= 1.0"
  
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
    kubernetes = {
      source  = "hashicorp/kubernetes"
      version = "~> 2.0"
    }
    helm = {
      source  = "hashicorp/helm"
      version = "~> 2.0"
    }
  }
  
  # TODO: Configure remote state backend
  # backend "s3" {
  #   bucket = "sensehome-terraform-state"
  #   key    = "terraform.tfstate"
  #   region = "us-east-1"
  # }
}

# TODO: Configure AWS provider
provider "aws" {
  region = var.aws_region
  
  # TODO: Add default tags
  default_tags {
    tags = {
      Project     = var.project_name
      Environment = var.environment
      ManagedBy   = "Terraform"
    }
  }
}

# TODO: Configure Kubernetes provider
provider "kubernetes" {
  # TODO: Configure after EKS cluster is created
  # host                   = module.eks.cluster_endpoint
  # cluster_ca_certificate = base64decode(module.eks.cluster_certificate_authority_data)
  # token                  = data.aws_eks_cluster_auth.cluster.token
}

# TODO: Configure Helm provider
provider "helm" {
  # TODO: Configure after EKS cluster is created
  # kubernetes {
  #   host                   = module.eks.cluster_endpoint
  #   cluster_ca_certificate = base64decode(module.eks.cluster_certificate_authority_data)
  #   token                  = data.aws_eks_cluster_auth.cluster.token
  # }
}

# TODO: Create VPC and networking resources
# module "vpc" {
#   source = "./modules/vpc"
#   
#   project_name = var.project_name
#   environment  = var.environment
#   vpc_cidr    = var.vpc_cidr
# }

# TODO: Create EKS cluster
# module "eks" {
#   source = "./modules/eks"
#   
#   project_name    = var.project_name
#   environment     = var.environment
#   cluster_name    = var.cluster_name
#   cluster_version = var.cluster_version
#   vpc_id         = module.vpc.vpc_id
#   subnet_ids     = module.vpc.private_subnet_ids
# }

# TODO: Create IAM roles and policies
# module "iam" {
#   source = "./modules/iam"
#   
#   project_name = var.project_name
#   environment  = var.environment
#   cluster_name = var.cluster_name
# }

# TODO: Create ECR repositories
# module "ecr" {
#   source = "./modules/ecr"
#   
#   project_name = var.project_name
#   environment  = var.environment
#   repositories = var.ecr_repositories
# }

# TODO: Create S3 buckets
# module "s3" {
#   source = "./modules/s3"
#   
#   project_name = var.project_name
#   environment  = var.environment
#   bucket_names = var.s3_bucket_names
# }

# TODO: Create monitoring and logging resources
# module "monitoring" {
#   source = "./modules/monitoring"
#   
#   project_name = var.project_name
#   environment  = var.environment
#   cluster_name = var.cluster_name
# } 