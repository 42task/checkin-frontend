FROM nginx:1.28-alpine
RUN apk add --no-cache python3 openssl
WORKDIR /workspace
ENV PYTHONDONTWRITEBYTECODE=1 NGINX_TEST_BINARY=/usr/sbin/nginx
ENTRYPOINT ["python3", "-m", "unittest", "discover", "-s", "docker/tests", "-p", "test_*.py", "-v"]
