# ==========================================
# Stage 1: Build JAR with Maven & Eclipse Temurin 21
# ==========================================
FROM maven:3.9-eclipse-temurin-21 AS builder
WORKDIR /build

COPY smartpark-backend/pom.xml smartpark-backend/
COPY smartpark-backend/src smartpark-backend/src

WORKDIR /build/smartpark-backend
RUN mvn clean package -DskipTests

# ==========================================
# Stage 2: Minimal Production Runtime
# ==========================================
FROM eclipse-temurin:21-jre-jammy
WORKDIR /app

RUN useradd -m -u 1001 smartpark && chown -R smartpark:smartpark /app
USER smartpark

COPY --from=builder --chown=smartpark:smartpark /build/smartpark-backend/target/smartpark-backend.jar /app/smartpark-backend.jar

ENV PORT=8080 \
    SPRING_PROFILES_ACTIVE=prod

EXPOSE 8080

ENTRYPOINT ["sh", "-c", "java -Dserver.port=${PORT:-8080} -Dspring.profiles.active=${SPRING_PROFILES_ACTIVE:-prod} -jar /app/smartpark-backend.jar"]
