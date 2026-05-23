<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\PostController;
use App\Http\Controllers\CommentController;
use App\Http\Controllers\CommentLikeController;
use App\Http\Controllers\PostLikeController;
use Illuminate\Support\Facades\Route;

Route::post('/register', [AuthController::class, 'register']);
Route::post('/login', [AuthController::class, 'login']);

Route::middleware('auth:api')->group(function () {
//    Route::get('/me', [AuthController::class, 'me']);
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::post('/refresh', [AuthController::class, 'refresh']);
    Route::get('/feed', [PostController::class, 'index']);
    Route::post('/post', [PostController::class, 'store']);
    Route::post('/posts/{post}/comments', [CommentController::class, 'store']);
    Route::delete('/comments/{comment}', [CommentController::class, 'destroy']);
    Route::get('/posts/{post}/comments', [CommentController::class, 'index']);
    Route::post('/posts/{post}/like', [PostLikeController::class, 'like']);
    Route::delete('/posts/{post}/like', [PostLikeController::class, 'unlike']);
    Route::get('/posts/{post}/likes', [PostLikeController::class, 'likes']);
    Route::post('/comments/{comment}/like', [CommentLikeController::class, 'like']);
    Route::delete('/comments/{comment}/like', [CommentLikeController::class, 'unlike']);
    Route::get('/comments/{comment}/likes', [CommentLikeController::class, 'likes']);
});


