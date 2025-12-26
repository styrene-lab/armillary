#!/bin/bash
# Build, push, and deploy to Kubernetes
# Usage: ./scripts/publish.sh [version]
# Example: ./scripts/publish.sh v0.2.0

set -e

cd "$(dirname "$0")/.."

VERSION="${1:-latest}"
IMAGE="cwilson613/armillary"
DEPLOYMENT="armillary"
NAMESPACE="default"

echo "=== Armillary Publish Pipeline ==="
echo "Version: $VERSION"
echo ""

# Step 1: TypeScript build check
echo "[1/5] Running TypeScript build check..."
npm run build
echo "Build check passed."
echo ""

# Step 2: Build Docker image
echo "[2/5] Building Docker image for linux/amd64..."
docker buildx build --platform linux/amd64 \
  -t "$IMAGE:$VERSION" \
  -t "$IMAGE:latest" \
  --push .
echo "Image pushed: $IMAGE:$VERSION"
echo ""

# Step 3: Update deployment if version specified
if [ "$VERSION" != "latest" ]; then
  echo "[3/5] Updating deployment image to $VERSION..."
  kubectl set image deployment/$DEPLOYMENT $DEPLOYMENT=$IMAGE:$VERSION -n $NAMESPACE
else
  echo "[3/5] Using latest tag, triggering rollout restart..."
  kubectl rollout restart deployment/$DEPLOYMENT -n $NAMESPACE
fi
echo ""

# Step 4: Wait for rollout
echo "[4/5] Waiting for rollout to complete..."
kubectl rollout status deployment/$DEPLOYMENT -n $NAMESPACE --timeout=120s
echo ""

# Step 5: Verify deployment
echo "[5/5] Verifying deployment..."
POD_STATUS=$(kubectl get pods -l app=$DEPLOYMENT -n $NAMESPACE -o jsonpath='{.items[0].status.phase}')
if [ "$POD_STATUS" = "Running" ]; then
  echo "Pod is running."
else
  echo "Warning: Pod status is $POD_STATUS"
fi

# Health check
echo "Running health check..."
sleep 3
HEALTH=$(curl -sk https://armillary.k8s.vanderlyn.house/health 2>&1)
if [ "$HEALTH" = "OK" ]; then
  echo "Health check passed."
else
  echo "Warning: Health check returned: $HEALTH"
fi

echo ""
echo "=== Publish Complete ==="
echo "Live at: https://armillary.k8s.vanderlyn.house"
