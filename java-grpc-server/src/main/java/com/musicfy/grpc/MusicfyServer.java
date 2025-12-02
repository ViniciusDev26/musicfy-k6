package com.musicfy.grpc;

import io.grpc.Server;
import io.grpc.ServerBuilder;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.io.IOException;
import java.util.concurrent.TimeUnit;

public class MusicfyServer {

    private static final Logger logger = LoggerFactory.getLogger(MusicfyServer.class);
    private static final int DEFAULT_PORT = 9090;

    private Server server;

    public void start() throws IOException {
        int port = getPort();

        server = ServerBuilder.forPort(port)
            .addService(new UserServiceImpl())
            .addService(new MusicServiceImpl())
            .addService(new PlaylistServiceImpl())
            .build()
            .start();

        logger.info("✓ Musicfy gRPC Server started on port {}", port);
        logger.info("Services available:");
        logger.info("  - UserService");
        logger.info("  - MusicService");
        logger.info("  - PlaylistService");

        Runtime.getRuntime().addShutdownHook(new Thread(() -> {
            logger.info("Shutting down gRPC server...");
            try {
                MusicfyServer.this.stop();
            } catch (InterruptedException e) {
                logger.error("Error during shutdown", e);
            }
            logger.info("Server shut down");
        }));
    }

    public void stop() throws InterruptedException {
        if (server != null) {
            server.shutdown().awaitTermination(30, TimeUnit.SECONDS);
        }
    }

    private void blockUntilShutdown() throws InterruptedException {
        if (server != null) {
            server.awaitTermination();
        }
    }

    private int getPort() {
        String portEnv = System.getenv("GRPC_PORT");
        if (portEnv != null && !portEnv.isEmpty()) {
            try {
                return Integer.parseInt(portEnv);
            } catch (NumberFormatException e) {
                logger.warn("Invalid GRPC_PORT value: {}. Using default port {}", portEnv, DEFAULT_PORT);
            }
        }
        return DEFAULT_PORT;
    }

    public static void main(String[] args) throws IOException, InterruptedException {
        logger.info("Starting Musicfy gRPC Server...");
        logger.info("Java Version: {}", System.getProperty("java.version"));

        final MusicfyServer server = new MusicfyServer();
        server.start();
        server.blockUntilShutdown();
    }
}
