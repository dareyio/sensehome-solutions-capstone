# SenseHome Solutions - Setup Guide

## Prerequisites

Before you begin, ensure you have the following installed and configured:

### Required Software
- **Node.js** 18+ and npm
- **Docker** and Docker Compose
- **Terraform** 1.0+
- **AWS CLI** with appropriate permissions
- **kubectl** configured for EKS
- **Git** for version control

### Required Accounts
- **AWS Account** with appropriate permissions for EKS, ECR, S3, and IAM
- **GitHub Account** for repository and CI/CD

## Local Development Setup

### 1. Clone the Repository
```bash
git clone <your-repo-url>
cd sensehome-solutions-capstone
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Configure Environment Variables
```bash
cp env.example .env
# Edit .env with your configuration values
```

### 4. Start Local Development Environment
```bash
# Build and start all services
npm run dev:build

# Or start without rebuilding
npm run dev

# Check service status
docker-compose ps
```

### 5. Access Services
- **API Gateway**: http://localhost:3000
- **User Management**: http://localhost:3001
- **Device Management**: http://localhost:3002
- **Device Ingestion**: http://localhost:3003
- **Analytics**: http://localhost:3004
- **Prometheus**: http://localhost:9090
- **Grafana**: http://localhost:3005 (admin/admin)

## AWS Infrastructure Setup

### 1. Configure AWS Credentials
```bash
aws configure
# Enter your AWS Access Key ID, Secret Access Key, and region
```

### 2. Initialize Terraform
```bash
cd infrastructure/terraform
terraform init
```

### 3. Review and Apply Infrastructure
```bash
# Review the plan
terraform plan

# Apply the infrastructure
terraform apply
```

### 4. Configure kubectl for EKS
```bash
aws eks update-kubeconfig --name sensehome-cluster --region us-east-1
```

## Kubernetes Deployment

### 1. Create Namespace
```bash
kubectl apply -f infrastructure/kubernetes/namespace.yaml
```

### 2. Deploy Services
```bash
# Deploy all services
kubectl apply -f infrastructure/kubernetes/

# Or deploy individually
kubectl apply -f infrastructure/kubernetes/api-gateway.yaml
kubectl apply -f infrastructure/kubernetes/user-management.yaml
```

### 3. Verify Deployment
```bash
kubectl get pods -n sensehome
kubectl get services -n sensehome
```

## CI/CD Pipeline Setup

### 1. Configure GitHub Secrets
Add the following secrets to your GitHub repository:

- `AWS_ACCESS_KEY_ID`: Your AWS access key
- `AWS_SECRET_ACCESS_KEY`: Your AWS secret key
- `AWS_ACCOUNT_ID`: Your AWS account ID

### 2. Push to Main Branch
The CI/CD pipeline will automatically trigger on pushes to the main branch.

### 3. Monitor Pipeline
Check the Actions tab in your GitHub repository to monitor the pipeline execution.

## Monitoring and Observability

### 1. Access Prometheus
- URL: http://localhost:9090 (local) or your EKS cluster endpoint
- Check targets and metrics collection

### 2. Access Grafana
- URL: http://localhost:3005 (local) or your EKS cluster endpoint
- Default credentials: admin/admin
- Configure Prometheus as a data source

### 3. View Logs
```bash
# View logs for specific pods
kubectl logs -f <pod-name> -n sensehome

# View logs for specific services
kubectl logs -f deployment/api-gateway -n sensehome
```

## Troubleshooting

### Common Issues

#### Docker Compose Issues
```bash
# Clean up containers and volumes
docker-compose down -v
docker system prune -a

# Rebuild services
npm run dev:build
```

#### Kubernetes Issues
```bash
# Check pod status
kubectl describe pod <pod-name> -n sensehome

# Check service endpoints
kubectl get endpoints -n sensehome

# Check events
kubectl get events -n sensehome --sort-by='.lastTimestamp'
```

#### Terraform Issues
```bash
# Clean up and reinitialize
terraform destroy
terraform init
terraform plan
terraform apply
```

### Health Checks
All services provide health check endpoints:
- `/health` - Basic service health
- Check Docker container health with `docker ps`

## Next Steps

After completing the setup:

1. **Implement Business Logic**: Complete the TODO items in each microservice
2. **Add Tests**: Implement unit and integration tests
3. **Configure Monitoring**: Set up custom dashboards and alerts
4. **Security Hardening**: Implement proper authentication and authorization
5. **Performance Optimization**: Add caching and optimize database queries
6. **Documentation**: Complete API documentation and user guides

## Support

For additional help:
- Check the troubleshooting section above
- Review the main README.md file
- Check service logs for specific error messages
- Refer to the architecture documentation in `docs/ARCHITECTURE.md` 